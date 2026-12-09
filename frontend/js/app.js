(() => {
  "use strict";
  const q = (sel, root = document) => root.querySelector(sel);
  const qa = (sel, root = document) => [...root.querySelectorAll(sel)];
  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  } [c]));
  const money = n => "₹" + Number(n || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  });
  const fmtDate = date => new Date(date + "T12:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
  const token = () => sessionStorage.getItem("elora_token") || localStorage.getItem("elora_token");
  const currentUser = () => {
    try {
      return JSON.parse(localStorage.getItem("elora_user") || "null")
    } catch {
      return null
    }
  };
  const authHeader = () => token() ? {
    "Authorization": "Bearer " + token()
  } : {};
  const url = (path) => "/" + path.replace(/^\//, "");
  const api = async (path, opts = {}) => {
    const response = await fetch(url(path), {
      ...opts,
      headers: {
        "Content-Type": "application/json",
        ...authHeader(),
        ...(opts.headers || {})
      }
    });
    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("json") ? await response.json() : await response.text();
    if (!response.ok) throw Error(data?.message || "Request failed (" + response.status + ")");
    return data;
  };
  const toast = (message, type = "success") => {
    let el = q("#toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.className = "toast " + type;
    requestAnimationFrame(() => el.classList.add("show"));
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => el.classList.remove("show"), 4500);
  };
  const requireLogin = () => {
    if (token()) return true;
    location.href = "/login.html?next=" + encodeURIComponent(location.pathname + location.search);
    return false
  };
  const params = new URLSearchParams(location.search);
  const images = [
    "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?auto=format&fit=crop&w=900&q=85",
    "https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=900&q=85"
  ];

  function serviceCard(s, i = 0) {
    return '<article class="service-card reveal"><div class="service-image"><img loading="lazy" src="' +
      images[i % images.length] + '" alt="Salon beauty treatment"><span class="service-number">' + String(
        i + 1).padStart(2, "0") + ' / 0' + Math.max(i + 1, 3) +
      '</span></div><div class="service-body"><h3>' + escapeHTML(s.name) + '</h3><p>' + escapeHTML(s
        .description) + '</p><div class="service-meta"><span>◷ ' + Number(s.duration) +
      ' MIN &nbsp; · &nbsp; <strong>' + money(s.price) +
      '</strong></span><a class="round-arrow" href="/booking.html?serviceId=' + encodeURIComponent(s.id) +
      '" aria-label="Book ' + escapeHTML(s.name) + '">↗</a></div></div></article>'
  }

  function empty(title, text, href = "/services.html", label = "EXPLORE SERVICES") {
    return '<div class="empty-state"><span class="empty-icon">✳</span><h3>' + escapeHTML(title) +
      '</h3><p>' + escapeHTML(text) + '</p><a class="btn" href="' + href + '">' + label + ' ↗</a></div>'
  }

  function initNav() {
    const nav = q("#navbar");
    const links = q("#navLinks");
    const toggle = q("#menuToggle");
    const account = q("#accountLink");

    window.addEventListener("scroll", () => {
      nav?.classList.toggle("scrolled", window.scrollY > 15);
    }, {
      passive: true
    });

    toggle?.addEventListener("click", () => {
      const open = links.classList.toggle("open");
      document.body.classList.toggle("menu-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = open ? "×" : "☰";
    });

    const applyRole = (user) => {
      if (!user) return;
      localStorage.setItem("elora_user", JSON.stringify({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      }));
      if (user.role === "admin") {
        const adminLinks = [
          ["DASHBOARD", "/admin.html"],
          ["APPOINTMENTS", "/admin.html?tab=appointments"],
          ["SERVICES", "/admin.html?tab=services"],
          ["STAFF", "/admin.html?tab=staff"],
          ["CUSTOMERS", "/admin.html?tab=customers"],
        ];
        if (links) {
          links.innerHTML = adminLinks.map(([label, href]) =>
            '<a href="' + href + '">' + label + '</a>'
          ).join("");
        }
        const logo = q("#navbar .logo");
        if (logo) logo.href = "/admin.html";
        if (account) {
          account.textContent = "SIGN OUT ↗";
          account.href = "#logout";
          account.onclick = (event) => {
            event.preventDefault();
            signout();
          };
        }
        if (["booking", "appointments", "payment"].includes(document.body.dataset.page)) {
          location.replace("/admin.html");
          return;
        }
      } else {
        if (account) {
          account.textContent = user.name.split(" ")[0].toUpperCase() + " ↗";
          account.href = "/profile.html";
        }
        if (document.body.dataset.page === "admin") {
          location.replace("/profile.html");
          return;
        }
      }
      const active = location.pathname.split("/").pop() || "index.html";
      qa(".nav-links a").forEach(a => a.classList.toggle("active",
        a.getAttribute("href")?.split("?")[0].endsWith(active)));
    };

    if (document.body.dataset.page === "admin" && links) links.innerHTML = "";
    if (token()) {
      api("/user/profile").then(({
          user
        }) => applyRole(user))
        .catch(() => {
          localStorage.removeItem("elora_user");
          if (document.body.dataset.page === "admin") {
            location.replace("/login.html?next=%2Fadmin.html");
          }
        });
    } else if (document.body.dataset.page !== "admin") {
      const user = currentUser();
      if (user && !token()) localStorage.removeItem("elora_user");
    }

    const year = q("#year");
    if (year) year.textContent = new Date().getFullYear();
  }

  function todayIST() {
    return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  }

  function attachDatePicker(input, onChange) {
    if (!input) return null;
    input.min = todayIST();
    if (!input.value || input.value < input.min) input.value = input.min;
    if (!window.flatpickr) {
      input.type = "date";
      if (onChange) input.addEventListener("change", onChange);
      return null;
    }
    return window.flatpickr(input, {
      dateFormat: "Y-m-d",
      altInput: true,
      altFormat: "j F Y",
      disableMobile: true,
      minDate: todayIST(),
      defaultDate: input.value,
      monthSelectorType: "static",
      nextArrow: "›",
      prevArrow: "‹",
      onChange: () => onChange?.(),
    });
  }

  function motion() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gs = window.gsap;
    if (!gs || reduce) {
      qa(".reveal").forEach(el => {
        el.style.opacity = "1";
        el.style.transform = "none";
      });
      return;
    }
    if (window.ScrollTrigger) gs.registerPlugin(ScrollTrigger);
    if (!window.__eloraHeroAnimated) {
      window.__eloraHeroAnimated = true;
      const hero = qa(".hero .eyebrow,.hero .display,.hero .lead,.hero .hero-note");
      if (hero.length) gs.from(hero, {
        y: 22,
        duration: .8,
        stagger: .12,
        ease: "power3.out",
        clearProps: "transform"
      });
      const cover = q(".hero-media img");
      if (cover) gs.from(cover, {
        scale: 1.08,
        duration: 1.7,
        ease: "power2.out",
        clearProps: "transform"
      });
    }
    qa(".reveal:not([data-motion])").forEach(el => {
      el.dataset.motion = "1";
      const play = () => gs.from(el, {
        y: 24,
        duration: .7,
        ease: "power2.out",
        clearProps: "transform"
      });
      if (window.ScrollTrigger && el.getBoundingClientRect().top > innerHeight) {
        ScrollTrigger.create({
          trigger: el,
          start: "top 94%",
          once: true,
          onEnter: play
        });
      } else {
        play();
      }
    });
    qa(".parallax-image:not([data-motion])").forEach(el => {
      el.dataset.motion = "1";
      if (window.ScrollTrigger) {
        gs.to(el, {
          yPercent: -5,
          ease: "none",
          scrollTrigger: {
            trigger: el.parentElement,
            start: "top bottom",
            end: "bottom top",
            scrub: true
          }
        });
      }
    });
  }

  function modal(title, html, onReady) {
    const overlay = q("#overlay");
    if (!overlay) return;
    overlay.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-label="' + escapeHTML(
        title) + '"><div class="modal-top"><h3>' + escapeHTML(title) +
      '</h3><button class="close-modal" aria-label="Close">×</button></div>' + html + '</div>';
    overlay.classList.add("open");
    q(".close-modal", overlay).addEventListener("click", closeModal);
    overlay.onclick = e => {
      if (e.target === overlay) closeModal()
    };
    q("input,select,textarea,button", overlay)?.focus();
    onReady?.(overlay);
  }

  function closeModal() {
    q("#overlay")?.classList.remove("open")
  }

  function signout() {
    localStorage.removeItem("elora_token");
    sessionStorage.removeItem("elora_token");
    localStorage.removeItem("elora_user");
    location.href = "/index.html"
  }
  async function home() {
    const dest = q("#featuredServices");
    if (!dest) return;
    try {
      const services = await api("/services");
      dest.innerHTML = services.length ? services.slice(0, 3).map(serviceCard).join("") : empty(
        "Our menu is being curated", "Services will appear here as soon as the salon publishes them.");
      motion()
    } catch (e) {
      dest.innerHTML = empty("Couldn't load services", e.message)
    }
    const reviews = q("#reviewStrip");
    if (reviews) try {
      const data = await api("/reviews");
      const recent = data.slice(0, 3);
      reviews.innerHTML = recent.length ? recent.map(v =>
        '<div class="review-card reveal"><div class="review-stars">' + ("★".repeat(v.rating)) +
        '</div><h3>' + escapeHTML(v.service?.name || "A beautiful experience") + '</h3><p>“' +
        escapeHTML(v.comment) + '”</p><span class="eyebrow">' + escapeHTML(v.user?.name || "Guest") +
        '</span></div>').join("") : "";
      motion()
    } catch {}
  }
  async function services() {
    const dest = q("#catalogueGrid");
    if (!dest) return;
    try {
      const data = await api("/services");
      window._services = data;
      dest.innerHTML = data.length ? data.map(serviceCard).join("") : empty(
        "Something beautiful is coming", "No services have been added yet.");
      motion()
    } catch (e) {
      dest.innerHTML = empty("Unable to load services", e.message)
    }
  }
  async function auth(page) {
    const form = q("#authForm");
    if (!form) return;
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const btn = q("button[type=submit]", form),
        old = btn.textContent;
      btn.disabled = true;
      btn.textContent = "PLEASE WAIT…";
      try {
        const fd = Object.fromEntries(new FormData(form));
        delete fd.remember;
        if (page === "signup") {
          await api("/user/signup", {
            method: "POST",
            body: JSON.stringify(fd)
          });
          toast("Account created. Welcome to ÉLORA!");
          location.href = "/login.html";
          return;
        }
        const result = await api("/user/login", {
          method: "POST",
          body: JSON.stringify(fd)
        });
        localStorage.setItem("elora_token", result.token);
        localStorage.setItem("elora_user", JSON.stringify(result.user));
        toast("Welcome back, " + result.user.name.split(" ")[0] + "!");
        const next = params.get("next");
        location.href = result.user.role === "admin" ? "/admin.html" : (next && next.startsWith(
            "/") && !next.startsWith("//") && !next.startsWith("/admin.html") ? next :
          "/booking.html");
      } catch (err) {
        toast(err.message, "error")
      } finally {
        btn.disabled = false;
        btn.textContent = old
      }
    });
  }
  async function profile() {
    if (!requireLogin()) return;
    const form = q("#profileForm");
    if (!form) return;
    try {
      const {
        user
      } = await api("/user/profile");
      for (const k of ["name", "email", "phone", "preferences"])
        if (form.elements[k]) form.elements[k].value = user[k] || "";
      q("#profileGreeting").textContent = "Hello, " + user.name.split(" ")[0] + ".";
      q("#roleLabel").textContent = user.role.toUpperCase();
      if (user.role === "staff" || user.role === "admin") q("#staffReviewLink")?.classList.remove(
        "hidden");
    } catch (e) {
      toast(e.message, "error");
      return
    }
    form.addEventListener("submit", async e => {
      e.preventDefault();
      try {
        const fd = Object.fromEntries(new FormData(form));
        const result = await api("/user/profile", {
          method: "PUT",
          body: JSON.stringify(fd)
        });
        const u = currentUser();
        localStorage.setItem("elora_user", JSON.stringify({
          ...u,
          name: result.user.name,
          email: result.user.email
        }));
        toast("Your profile has been updated")
      } catch (err) {
        toast(err.message, "error")
      }
    });
    q("#logoutBtn")?.addEventListener("click", signout);
    q("#staffReviewLink")?.addEventListener("click", async () => {
      try {
        const arr = await api("/reviews");
        modal("Customer reviews", '<div class="list-stack">' + arr.map(x =>
          '<div class="review-card"><span class="review-stars">' + ("★".repeat(x.rating)) +
          '</span><p>' + escapeHTML(x.comment) + '</p><small>' + escapeHTML(x.staff?.name ||
            "") + '</small><button class="btn small" data-reply="' + x.id +
          '">Reply</button><div class="muted">' + escapeHTML(x.staffReply || "") +
          '</div></div>').join("") + '</div>', overlay => qa("[data-reply]", overlay).forEach(
          btn => btn.onclick = () => replyReview(btn.dataset.reply)));
      } catch (e) {
        toast(e.message, "error")
      }
    });
  }

  function replyReview(id) {
    modal("Reply to a review",
      '<form id="replyForm"><div class="field"><label>Your reply</label><textarea name="reply" required></textarea></div><button class="btn" type="submit">POST REPLY ↗</button></form>',
      overlay => q("#replyForm", overlay).onsubmit = async e => {
        e.preventDefault();
        try {
          await api("/reviews/" + id + "/reply", {
            method: "PUT",
            body: JSON.stringify({
              reply: new FormData(e.target).get("reply")
            })
          });
          toast("Reply posted");
          closeModal()
        } catch (err) {
          toast(err.message, "error")
        }
      })
  }
  async function booking() {
    if (!requireLogin()) return;
    try {
      const {
        user
      } = await api("/user/profile");
      if (user.role !== "customer") {
        location.replace(user.role === "admin" ? "/admin.html" : "/profile.html");
        return;
      }
    } catch (error) {
      toast(error.message, "error");
      return;
    }
    const serviceSelect = q("#serviceSelect"),
      staffSelect = q("#staffSelect"),
      date = q("#bookingDate"),
      slotsEl = q("#slotGrid"),
      form = q("#bookingForm");
    if (!form) return;
    const state = {
      service: null,
      staff: null,
      time: null
    };
    const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
    date.min = today();
    date.value = date.min;
    const updateSummary = () => {
      q("#sumService").textContent = state.service?.name || "—";
      q("#sumStaff").textContent = state.staff?.name || "—";
      q("#sumDate").textContent = date.value ? fmtDate(date.value) : "—";
      q("#sumTime").textContent = state.time || "—";
      q("#sumPrice").textContent = state.service ? money(state.service.price) : "—"
    };
    const listSlots = async () => {
      state.time = null;
      updateSummary();
      if (!state.staff || !state.service || !date.value) {
        slotsEl.innerHTML =
          '<p class="muted">Select a service, professional and date to see appointments.</p>';
        return
      }
      slotsEl.innerHTML = '<span class="loader" aria-label="Loading"></span>';
      try {
        const data = await api("/appointments/available-slots?" + new URLSearchParams({
          serviceId: state.service.id,
          staffId: state.staff.id,
          date: date.value
        }));
        slotsEl.innerHTML = data.slots.length ? data.slots.map(s =>
            '<button type="button" class="slot" data-time="' + s.startTime + '">' + s.startTime +
            '</button>').join("") :
          '<p class="muted">No available slots on this day. Try another date.</p>';
        qa("[data-time]", slotsEl).forEach(btn => btn.addEventListener("click", () => {
          qa(".slot", slotsEl).forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          state.time = btn.dataset.time;
          updateSummary()
        }));
      } catch (e) {
        slotsEl.innerHTML = '<p class="inline-error">' + escapeHTML(e.message) + '</p>';
      }
    };
    try {
      const services = await api("/services");
      serviceSelect.innerHTML = '<option value="">Choose your treatment</option>' + services.map(s =>
        '<option value="' + s.id + '">' + escapeHTML(s.name) + ' · ' + money(s.price) + ' · ' + s
        .duration + ' min</option>').join("");
      const selectId = params.get("serviceId");
      if (services.some(s => String(s.id) === selectId)) serviceSelect.value = selectId;
      serviceSelect.onchange = async () => {
        state.service = services.find(s => String(s.id) === serviceSelect.value) || null;
        state.staff = null;
        state.time = null;
        staffSelect.innerHTML = '<option value="">Loading professionals…</option>';
        try {
          const staff = await api("/staff");
          window._bookingStaff = staff.filter(p => p.services?.some(s => s.id === state.service?.id));
          staffSelect.innerHTML = '<option value="">Choose your professional</option>' + window
            ._bookingStaff.map(s => '<option value="' + s.id + '">' + escapeHTML(s.name) + ' · ' +
              escapeHTML(s.specializations || "Beauty specialist") + '</option>').join("");
          if (!window._bookingStaff.length) staffSelect.innerHTML =
            '<option value="">No professionals assigned</option>';
        } catch (e) {
          staffSelect.innerHTML = '<option value="">Unable to load staff</option>';
          toast(e.message, "error")
        }
        listSlots();
      };
      staffSelect.onchange = () => {
        state.staff = (window._bookingStaff || []).find(s => String(s.id) === staffSelect.value) ||
          null;
        listSlots()
      };
      attachDatePicker(date, listSlots);
      if (serviceSelect.value) await serviceSelect.onchange();
    } catch (e) {
      toast(e.message, "error")
    }
    form.onsubmit = async e => {
      e.preventDefault();
      if (!state.service || !state.staff || !date.value || !state.time) return toast(
        "Choose a service, professional, date and available time.", "error");
      const btn = q("#reserveBtn");
      btn.disabled = true;
      btn.textContent = "RESERVING…";
      try {
        const result = await api("/appointments/book", {
          method: "POST",
          body: JSON.stringify({
            serviceId: state.service.id,
            staffId: state.staff.id,
            date: date.value,
            startTime: state.time
          })
        });
        sessionStorage.setItem("elora_pending_appointment", String(result.appointment.id));
        const order = await api("/payment/create-order", {
          method: "POST",
          body: JSON.stringify({
            appointmentId: result.appointment.id
          })
        });
        if (!window.Cashfree) throw Error(
          "Payment checkout did not load. Your reservation will expire in 15 minutes.");
        const checkout = window.Cashfree({
          mode: "sandbox"
        });
        await checkout.checkout({
          paymentSessionId: order.paymentSessionId,
          redirectTarget: "_self"
        });
      } catch (err) {
        toast(err.message, "error");
        btn.disabled = false;
        btn.textContent = "PROCEED TO SECURE PAYMENT ↗"
      }
    };
  }
  async function downloadInvoice(appointmentId) {
    try {
      const response = await fetch("/invoices/" + encodeURIComponent(appointmentId), {
        headers: authHeader(),
      });
      if (!response.ok) {
        const message = await response.json().catch(() => ({}));
        throw new Error(message.message || "Unable to download invoice");
      }
      const blob = await response.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = "ELORA-invoice-" + appointmentId + ".pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 3000);
    } catch (error) {
      toast(error.message, "error");
    }
  }
  async function paymentSuccess() {
    const out = q("#paymentResult");
    if (!out) return;
    const orderId = params.get("order_id") || params.get("orderId");
    if (!orderId) {
      out.innerHTML = empty("Payment details missing",
        "Return to your appointments to see your reservation.", "/myAppointments.html",
        "MY APPOINTMENTS");
      return
    }
    if (!requireLogin()) return;
    try {
      const data = await api("/payment/status/" + encodeURIComponent(orderId));
      if (data.status === "paid" && ["confirmed", "rescheduled", "completed"].includes(data
          .appointmentStatus)) {
        out.innerHTML =
          '<div class="empty-state"><span class="empty-icon">✳</span><h3>Beautiful. You’re booked.</h3><p>Your payment was verified. Your PDF invoice is ready.</p><button class="btn" id="successInvoice">DOWNLOAD INVOICE ↓</button> <a class="btn outline" href="/myAppointments.html">MY BOOKINGS ↗</a></div>';
        q("#successInvoice").onclick = () => downloadInvoice(data.appointmentId);
      } else out.innerHTML = empty("Payment status: " + data.status, "Your booking is currently " + data
        .appointmentStatus + ". Contact the salon if payment was deducted.", "/myAppointments.html",
        "CHECK APPOINTMENTS");
    } catch (e) {
      out.innerHTML = empty("Couldn't verify payment", e.message, "/myAppointments.html",
        "MY APPOINTMENTS")
    }
  }
  async function appointments() {
    if (!requireLogin()) return;
    const dest = q("#appointmentList");
    if (!dest) return;
    const load = async () => {
      try {
        const rows = await api("/appointments/my");
        const active = rows.filter(x => !["cancelled", "completed"].includes(x.status));
        q("#bookingCount").textContent = active.length;
        dest.innerHTML = rows.length ? rows.map(a => {
          const canChange = ["confirmed", "rescheduled"].includes(a.status) && (!a.refund || [
            "FAILED", "CANCELLED"
          ].includes(a.refund.status));
          return '<article class="appointment-card"><div class="date-block"><b>' + escapeHTML(a
              .date.slice(8, 10)) + '</b><span>' + escapeHTML(fmtDate(a.date).split(" ")[1]) +
            '</span></div><div><h3>' + escapeHTML(a.service?.name || "Appointment") + '</h3><p>' +
            escapeHTML(a.staff?.name || "Salon professional") + ' · ' + String(a.startTime).slice(
              0, 5) + ' · ' + money(a.amount) + '</p><span class="status ' + escapeHTML(a
              .status) + '">' + escapeHTML(a.status.replaceAll("_", " ")) +
            '</span>' + (a.refund ? '<p class="fine-print">Cashfree refund: ' + escapeHTML(a
              .refund.status) + '</p>' : '') + '</div><div class="appointment-actions">' + (
              canChange ?
              '<button class="btn small outline" data-reschedule="' + a.id +
              '">RESCHEDULE</button>' : '') + (a.status === "pending_payment" ?
              '<button class="btn small outline" data-verify="' + a.id +
              '">CHECK PAYMENT</button>' : '') + (['confirmed', 'rescheduled', 'pending_payment']
              .includes(a.status) && a.paymentStatus !== "paid" ? '<button class="btn small ghost" data-cancel="' + a.id +
              '">CANCEL</button>' : '') + (a.paymentStatus === "paid" ?
              '<button class="btn small outline" data-invoice="' + a.id + '">INVOICE ↓</button>' :
              '') + (a.status === "completed" ? '<button class="btn small" data-review="' + a.id +
              '">REVIEW ↗</button>' : '') + '</div></article>'
        }).join("") : empty("Your story starts here", "You haven't made any appointments yet.");
        qa("[data-verify]", dest).forEach(btn => btn.onclick = async () => {
          btn.disabled = true;
          const previous = btn.textContent;
          btn.textContent = "CHECKING…";
          try {
            const result = await api("/payment/appointment/" + btn.dataset.verify);
            const verified = await api("/payment/status/" + encodeURIComponent(result.orderId));
            toast(verified.appointmentStatus === "confirmed" ?
              "Payment verified. Your appointment is confirmed." : verified.needsSupport ?
              "Payment needs salon assistance. Please contact the salon." :
              "Payment status: " + verified.status, verified.needsSupport ? "error" :
              "success");
            await load();
          } catch (err) {
            toast(err.message, "error");
            btn.disabled = false;
            btn.textContent = previous;
          }
        });
        qa("[data-cancel]", dest).forEach(btn => btn.onclick = async () => {
          if (!confirm(
              "Cancel this appointment? The salon applies a 2-hour cancellation policy."))
            return;
          try {
            await api("/appointments/" + btn.dataset.cancel + "/cancel", {
              method: "PUT"
            });
            toast("Appointment cancelled");
            load()
          } catch (e) {
            toast(e.message, "error")
          }
        });
        qa("[data-invoice]", dest).forEach(btn => btn.onclick = () => downloadInvoice(btn.dataset
          .invoice));
        qa("[data-review]", dest).forEach(btn => btn.onclick = () => modal("Share your experience",
          '<form id="reviewForm"><div class="field"><label>Rating</label><select name="rating" required><option value="5">★★★★★ — Excellent</option><option value="4">★★★★ — Great</option><option value="3">★★★ — Good</option><option value="2">★★ — Fair</option><option value="1">★ — Poor</option></select></div><div class="field"><label>Your feedback</label><textarea name="comment" required placeholder="Tell us about your visit…"></textarea></div><button class="btn" type="submit">POST REVIEW ↗</button></form>',
          overlay => q("#reviewForm", overlay).onsubmit = async e => {
            e.preventDefault();
            try {
              const fd = Object.fromEntries(new FormData(e.target));
              await api("/reviews", {
                method: "POST",
                body: JSON.stringify({
                  appointmentId: Number(btn.dataset.review),
                  rating: Number(fd.rating),
                  comment: fd.comment
                })
              });
              closeModal();
              toast("Thank you for your review!")
            } catch (err) {
              toast(err.message, "error")
            }
          }));
        qa("[data-reschedule]", dest).forEach(btn => btn.onclick = async () => {
          const a = rows.find(x => x.id === Number(btn.dataset.reschedule));
          modal("Choose another time",
            '<form id="rescheduleForm"><div class="field"><label>New date</label><input type="date" name="date" required></div><div class="field"><label>Available times</label><div id="rescheduleSlots" class="slot-grid">Choose a date</div></div><button type="submit" class="btn">SAVE NEW TIME ↗</button></form>',
            overlay => {
              const f = q("#rescheduleForm", overlay),
                dt = f.elements.date,
                holder = q("#rescheduleSlots", overlay);
              dt.min = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
              dt.value = a.date;
              let chosen = "";
              const refresh = async () => {
                holder.innerHTML = '<span class="loader"></span>';
                chosen = "";
                try {
                  const result = await api("/appointments/available-slots?" +
                    new URLSearchParams({
                      serviceId: a.serviceId,
                      staffId: a.staffId,
                      date: dt.value
                    }));
                  let arr = result.slots;
                  if (a.date === dt.value && !arr.some(s => s.startTime === a.startTime
                      .slice(0, 5))) arr.unshift({
                    startTime: a.startTime.slice(0, 5)
                  });
                  holder.innerHTML = arr.length ? arr.map(s =>
                    '<button type="button" class="slot" data-time="' + s.startTime +
                    '">' + s.startTime + '</button>').join("") : 'No slots available';
                  qa("[data-time]", holder).forEach(b => b.onclick = () => {
                    chosen = b.dataset.time;
                    qa(".slot", holder).forEach(x => x.classList.remove("active"));
                    b.classList.add("active")
                  })
                } catch (e) {
                  holder.textContent = e.message
                }
              };
              attachDatePicker(dt, refresh);
              refresh();
              f.onsubmit = async e => {
                e.preventDefault();
                if (!chosen) return toast("Select a time slot", "error");
                try {
                  await api("/appointments/" + a.id + "/reschedule", {
                    method: "PUT",
                    body: JSON.stringify({
                      date: dt.value,
                      startTime: chosen
                    })
                  });
                  closeModal();
                  toast("Appointment rescheduled");
                  load()
                } catch (err) {
                  toast(err.message, "error")
                }
              };
            })
        });
      } catch (e) {
        dest.innerHTML = empty("Unable to load appointments", e.message)
      }
    };
    load();
  }
  window.E = {
    q,
    qa,
    api,
    toast,
    escapeHTML,
    money,
    fmtDate,
    serviceCard,
    empty,
    modal,
    closeModal,
    currentUser,
    requireLogin,
    authHeader,
    motion,
    signout,
    replyReview,
    attachDatePicker,
    downloadInvoice
  };
  document.addEventListener("DOMContentLoaded", () => {
    initNav();
    const page = document.body.dataset.page;
    const funcs = {
      home,
      services,
      login: () => auth("login"),
      signup: () => auth("signup"),
      profile,
      booking,
      appointments,
      payment: paymentSuccess
    };
    Promise.resolve(funcs[page]?.()).catch(e => {
      console.error(e);
      toast(e.message, "error")
    });
    motion();
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") closeModal()
    });
  });
})();