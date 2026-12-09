document.addEventListener("DOMContentLoaded", () => {
  const {
    q,
    qa,
    api,
    toast,
    escapeHTML: e,
    money,
    modal,
    closeModal,
    currentUser,
    requireLogin,
    replyReview,
    attachDatePicker
  } = window.E;
  if (!requireLogin()) return;
  async function checkAdmin() {
    try {
      const {
        user
      } = await api("/user/profile");
      if (user?.role !== "admin") {
        toast("This account does not have admin access. Sign in with an admin account.", "error");
        setTimeout(() => {
          location.href = "/profile.html"
        }, 2200);
        return false;
      }
      localStorage.setItem("elora_user", JSON.stringify({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }));
      return true;
    } catch (err) {
      toast(err.message, "error");
      return false;
    }
  }
  const requestedTab = new URLSearchParams(location.search).get("tab");
  let tab = ["overview", "appointments", "services", "staff", "hours", "customers", "reviews"].includes(
    requestedTab) ? requestedTab : "overview";
  let services = [],
    staff = [],
    appointments = [],
    customers = [],
    reviews = [],
    hours = [];
  const el = q("#adminContent");
  const safe = v => e(v);
  const btn = (label, action, id, extra = "") => '<button class="btn small ' + extra + '" data-action="' +
    action + '" data-id="' + id + '">' + label + '</button>';
  const field = (name, label, value = "", type = "text", required = true) =>
    '<div class="field"><label>' + label + '</label><input type="' + type + '" name="' + name +
    '" value="' + e(value ?? "") + '" ' + (required ? "required" : "") + '></div>';
  const textarea = (name, label, value = "") => '<div class="field"><label>' + label +
    '</label><textarea name="' + name + '">' + e(value ?? "") + '</textarea></div>';
  const blank = (title, text) => '<div class="empty-state"><span class="empty-icon">✳</span><h3>' + e(
    title) + '</h3><p>' + e(text) + '</p></div>';
  const table = (headers, rows) => '<div class="table-wrap"><table><thead><tr>' + headers.map(h =>
    '<th>' + h + '</th>').join("") + '</tr></thead><tbody>' + rows.join("") + '</tbody></table></div>';
  const tr = cells => '<tr>' + cells.map(c => '<td>' + c + '</td>').join("") + '</tr>';
  const status = x => '<span class="status ' + e(x) + '">' + e(String(x).replaceAll("_", " ")) +
    '</span>';
  async function load() {
    el.innerHTML =
      '<div class="panel" style="text-align:center"><span class="loader"></span> <span class="muted">Loading your salon…</span></div>';
    try {
      const result = await Promise.allSettled([api("/services"), api("/staff"), api(
        "/appointments/all"), api("/admin/customers"), api("/reviews"), api(
        "/services/salon-hours")]);
      [services, staff, appointments, customers, reviews, hours] = result.map(x => x.status ===
        "fulfilled" ? x.value : []);
      const fails = result.filter(x => x.status === "rejected");
      if (fails.length) toast(fails[0].reason.message, "error");
      render();
    } catch (err) {
      el.innerHTML = blank("Something went wrong", err.message)
    }
  }

  function render() {
    qa(".dashboard-nav button").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
    const title = {
      overview: "At a glance",
      appointments: "Appointments",
      services: "Our service menu",
      staff: "Your professionals",
      hours: "Opening hours",
      customers: "Customer accounts",
      reviews: "Guest reviews"
    } [tab];
    let html =
      '<div class="dashboard-toolbar"><div><span class="eyebrow">SALON MANAGEMENT</span><h2 class="dashboard-title">' +
      title + '</h2></div><span class="muted" style="font-size:11px">ÉLORA / ADMIN</span></div>';
    if (tab === "overview") {
      html += '<div class="stats"><div class="stat"><small>ALL APPOINTMENTS</small><strong>' +
        appointments.length + '</strong></div><div class="stat"><small>ACTIVE BOOKINGS</small><strong>' +
        appointments.filter(a => ["confirmed", "rescheduled"].includes(a.status)).length +
        '</strong></div><div class="stat"><small>CUSTOMERS</small><strong>' + customers.length +
        '</strong></div></div>';
      html += '<div class="panel"><h2>Upcoming appointments</h2>' + (appointments.length ? table(["Date",
        "Guest", "Service", "Status"
      ], appointments.slice(0, 7).map(a => tr([e(a.date) + " · " + e(a.startTime.slice(0, 5)), e(a
        .user?.name || "—"), e(a.service?.name || "—"), status(a.status)]))) : blank(
        "No appointments yet", "Guest appointments will appear here once booked.")) + '</div>';
    }
    if (tab === "appointments") {
      html += appointments.length ? table(["ID", "Date & time", "Customer", "Service", "Professional",
        "Payment", "Status", "Action"
      ], appointments.map(a => tr([
        "#" + a.id, e(a.date) + "<br>" + e(a.startTime.slice(0, 5)), e(a.user?.name || "—"), e(a
          .service?.name || "—"), e(a.staff?.name || "—"), status(a.paymentStatus), status(a
          .status),
        (["confirmed", "rescheduled"].includes(a.status) && (!a.refund || ["FAILED", "CANCELLED"]
          .includes(a.refund.status)) ? btn("RESCHEDULE", "reschedule", a.id,
          "outline") + btn("COMPLETE", "complete", a.id) : "") + (a.paymentStatus === "paid" ? (a
          .refund?.status === "SUCCESS" ? '<span class="status paid">REFUNDED</span>' : a
          .refund ? btn("CHECK REFUND", "refund-status", a.id, "outline") : btn("REFUND",
            "refund", a.id, "ghost")) : "") + (a.paymentStatus === "unpaid" && ["confirmed",
          "rescheduled",
          "pending_payment"
        ].includes(a.status) ? btn("CANCEL", "cancel", a.id, "ghost") : "")
      ]))) : blank("No appointments", "Bookings will appear here.");
    }
    if (tab === "services") {
      html +=
        '<div class="dashboard-toolbar"><span class="muted">Treatments, duration and pricing</span>' +
        btn("+ ADD SERVICE", "add-service", "0") + '</div>';
      html += services.length ? table(["Treatment", "Duration", "Price", "Availability", "Actions"],
        services.map(s => tr([e(s.name) + "<br><span class='muted'>" + e(s.description).slice(0, 65) +
          "</span>", s.duration + " min", money(s.price), (s.availability?.length || 0) + " slots",
          btn("EDIT", "edit-service", s.id, "ghost") + btn("SCHEDULE", "service-hours", s.id,
            "ghost") + btn("DELETE", "delete-service", s.id, "ghost")
        ]))) : blank("No services yet", "Add your first salon service.");
    }
    if (tab === "staff") {
      html +=
        '<div class="dashboard-toolbar"><span class="muted">Staff skills and weekly rosters</span>' + btn(
          "+ ADD PROFESSIONAL", "add-staff", "0") + '</div>';
      html += staff.length ? table(["Professional", "Specializations", "Assigned services", "Actions"],
        staff.map(s => tr([e(s.name) + "<br><span class='muted'>" + e(s.email) + "</span>", e(s
          .specializations || "—"), (s.services || []).map(v => e(v.name)).join(", ") || "—", btn(
          "EDIT", "edit-staff", s.id, "ghost") + btn("ASSIGN", "assign", s.id, "ghost") + btn(
          "SCHEDULE", "staff-hours", s.id, "ghost") + btn("STAFF LOGIN", "staff-login", s.id,
          "ghost") + btn("DELETE", "delete-staff", s.id, "ghost")]))) : blank("No professionals",
        "Add your first staff member.");
    }
    if (tab === "hours") {
      html +=
        '<p class="lead">Set the weekly opening hours for your salon. A service can only be booked when salon, staff and service schedules overlap.</p>';
      html += '<div class="panel"><form id="salonHoursForm">' + scheduleFields(hours) +
        '<button class="btn" type="submit">SAVE OPENING HOURS ↗</button></form></div>';
    }
    if (tab === "customers") {
      html += customers.length ? table(["Customer", "Email", "Phone", "Preferences", "Actions"], customers
        .map(u => tr([e(u.name), e(u.email), e(u.phone), e(u.preferences || "—"), btn("EDIT",
          "edit-customer", u.id, "ghost") + btn("DELETE", "delete-customer", u.id, "ghost")]))) : blank(
        "No customers yet", "Registered customers will appear here.");
    }
    if (tab === "reviews") {
      html += reviews.length ? '<div class="stack">' + reviews.map(x =>
        '<div class="review-card"><span class="review-stars">' + "★".repeat(x.rating) + '</span><h3>' +
        e(x.service?.name || "Service") + '</h3><p>“' + e(x.comment) + '”</p><p>By ' + e(x.user?.name ||
          "Customer") + ' · Staff: ' + e(x.staff?.name || "—") + '</p>' + (x.staffReply ?
          '<div class="review-reply">Staff response: ' + e(x.staffReply) + '</div>' : "") + btn("REPLY",
          "reply", x.id, "outline") + '</div>').join("") + '</div>' : blank("No reviews yet",
        "Customer feedback will appear after completed appointments.");
    }
    el.innerHTML = html;
    bindActions();
    if (tab === "hours") q("#salonHoursForm").onsubmit = async event => {
      event.preventDefault();
      try {
        await api("/services/salon-hours", {
          method: "PUT",
          body: JSON.stringify({
            hours: readSchedule(event.target, true)
          })
        });
        toast("Salon hours updated");
        load()
      } catch (err) {
        toast(err.message, "error")
      }
    };
  }
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function scheduleFields(existing = []) {
    return '<div class="stack" style="gap:9px;margin-bottom:22px">' + days.map((name, d) => {
      const a = existing.find(x => x.dayOfWeek === d);
      return '<div class="form-grid" style="align-items:center;border-bottom:1px solid #eee2d6;padding:8px 0"><div><label style="font-size:12px"><input type="checkbox" name="day' +
        d + '" ' + (a ? "checked" : "") + ' style="width:auto;margin-right:10px"> ' + name +
        '</label></div><div class="form-grid"><div class="field" style="margin:0"><input aria-label="' +
        name + ' start" type="time" name="start' + d + '" value="' + (a?.startTime?.slice(0, 5) ||
          "10:00") + '"></div><div class="field" style="margin:0"><input aria-label="' + name +
        ' end" type="time" name="end' + d + '" value="' + (a?.endTime?.slice(0, 5) || "19:00") +
        '"></div></div></div>'
    }).join("") + '</div>';
  }

  function readSchedule(form, salon = false) {
    const slots = [];
    days.forEach((d, i) => {
      if (form.elements["day" + i]?.checked) {
        const startTime = form.elements["start" + i].value,
          endTime = form.elements["end" + i].value;
        if (!startTime || !endTime || startTime >= endTime) throw Error("Invalid hours for " + d);
        slots.push({
          dayOfWeek: i,
          startTime,
          endTime,
          ...(salon ? {
            isOpen: true
          } : {})
        })
      }
    });
    return slots;
  }

  function showSchedule(title, existing, callback) {
    modal(title,
      '<form id="scheduleForm"><p class="form-help">Choose the days and time ranges when bookings are allowed.</p>' +
      scheduleFields(existing) + '<button type="submit" class="btn">SAVE SCHEDULE ↗</button></form>',
      overlay => {
        q("#scheduleForm", overlay).onsubmit = async event => {
          event.preventDefault();
          try {
            await callback(readSchedule(event.target));
            closeModal();
            toast("Schedule updated");
            load()
          } catch (err) {
            toast(err.message, "error")
          }
        }
      });
  }

  function showRefundDialog(id) {
    const appointment = appointments.find(a => a.id === Number(id));
    if (!appointment) return toast("Appointment not found", "error");

    modal("Refund appointment #" + id,
      '<p class="lead">This requests a full Cashfree refund of ' + money(appointment.amount) +
      '. You cannot reverse a successful refund.</p>' +
      '<form id="adminRefundForm"><div class="field"><label>Reason for refund</label><textarea name="reason" maxlength="300" required placeholder="Reason for customer refund"></textarea></div>' +
      '<button class="btn" type="submit">REQUEST FULL REFUND ↗</button></form>',
      overlay => {
        q("#adminRefundForm", overlay).onsubmit = async event => {
          event.preventDefault();
          const button = q('[type="submit"]', event.target);
          button.disabled = true;
          try {
            const reason = new FormData(event.target).get("reason");
            const data = await api("/admin/appointments/" + id + "/refund", {
              method: "POST",
              body: JSON.stringify({
                reason
              })
            });
            closeModal();
            toast("Cashfree refund: " + data.status);
            load();
          } catch (error) {
            toast(error.message, "error");
            button.disabled = false;
          }
        };
      }
    );
  }

  function adminReschedule(id) {
    const a = appointments.find(row => row.id === Number(id));
    if (!a) return toast("Appointment not found", "error");
    modal("Reschedule appointment #" + a.id,
      '<form id="adminRescheduleForm"><div class="field"><label>New date</label><input type="date" name="date" required></div><div class="field"><label>Available times</label><div class="slot-grid" id="adminSlots">Choose a date.</div></div><button class="btn" type="submit">SAVE NEW TIME ↗</button></form>',
      overlay => {
        const f = q("#adminRescheduleForm", overlay),
          date = f.elements.date,
          holder = q("#adminSlots", overlay);
        date.min = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
        date.value = a.date;
        let selected = "";
        const refresh = async () => {
          holder.innerHTML = '<span class="loader"></span>';
          selected = "";
          try {
            const result = await api("/appointments/available-slots?" + new URLSearchParams({
              serviceId: a.serviceId,
              staffId: a.staffId,
              date: date.value
            }));
            const options = result.slots;
            if (date.value === a.date && !options.some(x => x.startTime === String(a.startTime)
                .slice(0, 5))) options.unshift({
              startTime: String(a.startTime).slice(0, 5)
            });
            holder.innerHTML = options.length ? options.map(x =>
                '<button type="button" class="slot" data-slot="' + x.startTime + '">' + x
                .startTime + '</button>').join("") :
              '<p class="muted">No available times. Choose another date.</p>';
            qa("[data-slot]", holder).forEach(button => button.onclick = () => {
              selected = button.dataset.slot;
              qa(".slot", holder).forEach(b => b.classList.remove("active"));
              button.classList.add("active");
            });
          } catch (err) {
            holder.innerHTML = '<p class="inline-error">' + e(err.message) + '</p>'
          }
        };
        attachDatePicker(date, refresh);
        refresh();
        f.onsubmit = async event => {
          event.preventDefault();
          if (!selected) return toast("Select an available time", "error");
          try {
            await api("/appointments/" + id + "/reschedule", {
              method: "PUT",
              body: JSON.stringify({
                date: date.value,
                startTime: selected
              })
            });
            closeModal();
            toast("Appointment rescheduled");
            load();
          } catch (err) {
            toast(err.message, "error")
          }
        };
      });
  }

  function editService(id) {
    const item = services.find(x => x.id === Number(id));
    modal(item ? "Edit service" : "Add a service", '<form id="serviceForm">' + field("name",
        "Service name", item?.name) + textarea("description", "Description", item?.description) + field(
        "duration", "Duration (minutes)", item?.duration || 60, "number") + field("price",
        "Price (INR)", item?.price || 0, "number") +
      '<button class="btn" type="submit">SAVE SERVICE ↗</button></form>', overlay => {
        q("#serviceForm", overlay).onsubmit = async ev => {
          ev.preventDefault();
          try {
            const form = Object.fromEntries(new FormData(ev.target));
            form.duration = Number(form.duration);
            form.price = Number(form.price);
            await api(item ? "/services/" + item.id : "/services", {
              method: item ? "PUT" : "POST",
              body: JSON.stringify(form)
            });
            toast("Service saved");
            closeModal();
            load();
          } catch (err) {
            toast(err.message, "error")
          }
        }
      });
  }

  function editStaff(id) {
    const item = staff.find(x => x.id === Number(id));
    modal(item ? "Edit professional" : "Add a professional", '<form id="staffForm">' + field("name",
        "Full name", item?.name) + field("email", "Email", item?.email, "email") + field("phone",
        "Phone", item?.phone, "tel", false) + field("specializations", "Specializations", item
        ?.specializations || "", "text", false) + textarea("bio", "Short bio", item?.bio) +
      '<button class="btn" type="submit">SAVE PROFESSIONAL ↗</button></form>', overlay => {
        q("#staffForm", overlay).onsubmit = async ev => {
          ev.preventDefault();
          try {
            const form = Object.fromEntries(new FormData(ev.target));
            await api(item ? "/staff/" + item.id : "/staff", {
              method: item ? "PUT" : "POST",
              body: JSON.stringify(form)
            });
            toast("Professional saved");
            closeModal();
            load();
          } catch (err) {
            toast(err.message, "error")
          }
        }
      });
  }

  function assign(id) {
    const member = staff.find(x => x.id === Number(id));
    modal("Assign services · " + member.name,
      '<form id="assignForm"><p class="form-help">Select the services this professional is qualified to provide.</p><div class="stack" style="gap:12px;margin:20px 0">' +
      services.map(s => '<label style="font-size:13px"><input type="checkbox" name="service" value="' +
        s.id + '" ' + (member.services?.some(v => v.id === s.id) ? "checked" : "") +
        ' style="margin-right:12px"> ' + e(s.name) + '</label>').join("") +
      '</div><button class="btn" type="submit">SAVE ASSIGNMENTS ↗</button></form>', overlay => {
        q("#assignForm", overlay).onsubmit = async ev => {
          ev.preventDefault();
          try {
            const serviceIds = [...new FormData(ev.target).getAll("service")].map(Number);
            await api("/staff/" + id + "/services", {
              method: "PUT",
              body: JSON.stringify({
                serviceIds
              })
            });
            closeModal();
            toast("Services assigned");
            load()
          } catch (err) {
            toast(err.message, "error")
          }
        }
      });
  }

  function editCustomer(id) {
    const item = customers.find(x => x.id === Number(id));
    modal("Edit customer", '<form id="customerForm">' + field("name", "Name", item.name) + field("email",
        "Email", item.email, "email") + field("phone", "Phone", item.phone, "tel") + textarea(
        "preferences", "Preferences", item.preferences) +
      '<button class="btn" type="submit">SAVE CUSTOMER ↗</button></form>', overlay => {
        q("#customerForm", overlay).onsubmit = async ev => {
          ev.preventDefault();
          try {
            await api("/admin/customers/" + id, {
              method: "PUT",
              body: JSON.stringify(Object.fromEntries(new FormData(ev.target)))
            });
            closeModal();
            toast("Customer updated");
            load()
          } catch (err) {
            toast(err.message, "error")
          }
        }
      });
  }
  async function action(action, id) {
    try {
      if (action === "add-service" || action === "edit-service") return editService(id);
      if (action === "add-staff" || action === "edit-staff") return editStaff(id);
      if (action === "edit-customer") return editCustomer(id);
      if (action === "assign") return assign(id);
      if (action === "reschedule") return adminReschedule(id);
      if (action === "refund") return showRefundDialog(id);
      if (action === "refund-status") {
        const data = await api("/admin/appointments/" + id + "/refund");
        toast("Refund #" + data.refundId + ": " + data.status);
        load();
        return;
      }
      if (action === "staff-login") {
        if (!confirm(
            "Enable staff login? The professional must have registered using the same email as the staff profile."
          )) return;
        const result = await api("/admin/staff/" + id + "/activate-login", {
          method: "PUT"
        });
        toast(result.message);
        return;
      }
      if (action === "reply") return replyReview(id);
      if (action === "service-hours") {
        const item = services.find(x => x.id === Number(id));
        return showSchedule("Availability · " + item.name, item.availability, slots => api(
          "/services/" + id + "/availability", {
            method: "PUT",
            body: JSON.stringify({
              availability: slots
            })
          }))
      }
      if (action === "staff-hours") {
        const item = staff.find(x => x.id === Number(id));
        return showSchedule("Schedule · " + item.name, item.availability, slots => api("/staff/" + id +
          "/availability", {
            method: "PUT",
            body: JSON.stringify({
              availability: slots
            })
          }))
      }
      if (["delete-service", "delete-staff", "delete-customer", "cancel", "complete"].includes(
          action) && !confirm("Are you sure you want to " + action.replaceAll("-", " ") + "?")) return;
      const paths = {
        "delete-service": "/services/" + id,
        "delete-staff": "/staff/" + id,
        "delete-customer": "/admin/customers/" + id,
        "cancel": "/admin/appointments/" + id,
        "complete": "/admin/appointments/" + id
      };
      await api(paths[action], {
        method: action.startsWith("delete-") ? "DELETE" : "PUT",
        ...(action === "cancel" || action === "complete" ? {
          body: JSON.stringify({
            status: action === "complete" ? "completed" : "cancelled"
          })
        } : {})
      });
      toast("Changes saved");
      load();
    } catch (err) {
      toast(err.message, "error")
    }
  }

  function bindActions() {
    qa("[data-action]", el).forEach(button => button.onclick = () => action(button.dataset.action, button
      .dataset.id))
  }
  qa(".dashboard-nav button").forEach(button => button.onclick = () => {
    tab = button.dataset.tab;
    history.replaceState(null, "", "/admin.html?tab=" + tab);
    render();
    window.scrollTo({
      top: 0,
      behavior: "smooth"
    })
  });
  q("#adminRefresh")?.addEventListener("click", load);
  checkAdmin().then(ok => {
    if (ok) load();
  });
});