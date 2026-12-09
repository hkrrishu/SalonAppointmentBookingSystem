# AWS EC2 deployment — ÉLORA

The coursework specifies AWS deployment. **These are deployment instructions, not proof of an existing live deployment.** You must use your own AWS account, SSH key, domain and payment/email credentials.

## Recommended setup

- Ubuntu 24.04 EC2 instance.
- MySQL 8 on an appropriately secured instance or Amazon RDS MySQL (recommended for persistence).
- Node.js 20.19+ / current supported LTS and npm.
- Process supervision with PM2 or systemd.
- Nginx reverse proxy on ports 80/443.
- HTTPS using a domain and Certbot / Let's Encrypt (required for production payment return URL).

## Deployment steps

1. Launch EC2 Ubuntu and configure security group: allow **SSH 22 only from your IP**, HTTP 80 and HTTPS 443 publicly. Do not expose MySQL 3306 or Node port 3000 publicly.
2. SSH into the EC2 instance.
3. Install Node.js (20.19+), npm, git, Nginx and a secure MySQL server or provision RDS with private access.
4. Clone this repository; go into `backend`, run `npm ci`. For local dev-only npm installations, `npm install` is acceptable.
5. Create the MySQL database and dedicated DB user with least privilege. Set environment variables in `backend/.env`. Use a strong, unique JWT secret and **never commit** the .env file.
6. For a first-time demo, run `npm run seed` if you want sample catalogue and schedules. Replace demo staff contact information.
7. Start the app with `npm start`. Confirm `curl http://127.0.0.1:3000/health` returns JSON.
8. Set up a system service (example below) or PM2 to restart the app automatically.
9. Configure Nginx to reverse proxy your domain to localhost port 3000.
10. Issue a TLS certificate and enable HTTPS. Set `APP_URL=https://your-domain.example`, set Cashfree environment and credentials, add a verified Brevo sender, restart the Node service.
11. Test payment gateway return URLs, invoice downloads, reminder cron, and admin access from the deployed domain.

## Example systemd service

Edit `/etc/systemd/system/elora.service` (replace the Linux user and paths):

```ini
[Unit]
Description=Elora salon Node.js API
After=network.target mysql.service

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/SalonAppointmentBookingSystem/backend
Environment=NODE_ENV=production
ExecStart=/usr/bin/node app.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

The app reads secrets from `backend/.env`; restrict that file to the application user: `chmod 600 backend/.env`.

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now elora
sudo systemctl status elora
```

## Example Nginx config

```nginx
server {
    listen 80;
    server_name salon.example.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Replace `salon.example.com` and configure HTTPS via Certbot before accepting real payments. Redirect HTTP to HTTPS.

## Verification checklist

- [ ] Domain opens the ÉLORA landing page over HTTPS
- [ ] `/health`, `/services`, `/staff` return JSON
- [ ] Database remains persistent across app restart
- [ ] Admin and ordinary customer have different access
- [ ] Cashfree checkout works with the correct public `APP_URL` and merchant environment
- [ ] Verified Brevo sender delivers confirmation and scheduled reminder
- [ ] Invoice download returns a PDF
- [ ] `.env` and database port are not exposed
- [ ] Logs can be inspected with `journalctl -u elora -f`

## Important limitations

This demo uses `sequelize.sync()`; use database migrations and backups in a production environment. Payment refunds and a signed payment webhook are **not** implemented, so production-grade payments require further review. HTTPS, provider credentials, domain verification and EC2 provisioning are not automated by this repository.
