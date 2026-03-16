# Deployment Guide

## Production Deployment

### Prerequisites
- Docker and Docker Compose
- Node.js 18+ (for local development)
- MongoDB 7.0+

### Environment Variables

Create a `.env` file in the root directory:

```bash
# MongoDB Configuration
MONGO_ROOT_USERNAME=root
MONGO_ROOT_PASSWORD=your_secure_password_here
MONGO_DATABASE=employee_rating

# JWT Configuration
JWT_SECRET=your_very_secure_jwt_secret_key_here_at_least_32_characters
JWT_EXPIRE=7d

# CORS Configuration
CORS_ORIGIN=https://yourdomain.com

# Frontend Configuration
VITE_API_URL=https://api.yourdomain.com

# Production Environment
NODE_ENV=production
```

### Docker Production Deployment

1. **Clone the repository:**
```bash
git clone <repository-url>
cd employee-rating-system
```

2. **Set up environment:**
```bash
cp .env.example .env
# Edit .env with your production values
```

3. **Build and start services:**
```bash
docker-compose -f docker-compose.prod.yml up -d
```

4. **Verify deployment:**
```bash
# Check services status
docker-compose -f docker-compose.prod.yml ps

# Check logs
docker-compose -f docker-compose.prod.yml logs -f
```

### Manual Deployment

#### Backend Deployment

1. **Install dependencies:**
```bash
cd server
npm install --production
```

2. **Set environment variables:**
```bash
export NODE_ENV=production
export MONGO_URI=mongodb://username:password@host:port/database
export JWT_SECRET=your_secret_key
export PORT=5000
```

3. **Start the application:**
```bash
npm start
```

#### Frontend Deployment

1. **Install dependencies:**
```bash
cd client
npm install
```

2. **Build for production:**
```bash
npm run build
```

3. **Deploy to web server:**
- Copy `dist/` folder to your web server
- Configure Nginx to serve the static files
- Set up reverse proxy for API calls

### Nginx Configuration

Create Nginx configuration file:

```nginx
server {
    listen 80;
    server_name yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    ssl_certificate /path/to/ssl/cert.pem;
    ssl_certificate_key /path/to/ssl/private.key;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;

    # Frontend
    location / {
        root /path/to/frontend/dist;
        try_files $uri $uri/ /index.html;
        
        # Cache static assets
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
    }

    # API reverse proxy
    location /api {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### SSL Certificate Setup

#### Using Let's Encrypt

1. **Install Certbot:**
```bash
sudo apt-get update
sudo apt-get install certbot python3-certbot-nginx
```

2. **Obtain certificate:**
```bash
sudo certbot --nginx -d yourdomain.com
```

3. **Auto-renewal:**
```bash
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

### Database Setup

#### MongoDB Atlas (Cloud)

1. Create account at [MongoDB Atlas](https://www.mongodb.com/atlas)
2. Create new cluster
3. Configure network access (whitelist your server IP)
4. Create database user
5. Get connection string

#### Self-hosted MongoDB

1. **Install MongoDB:**
```bash
wget -qO - https://www.mongodb.org/static/pgp/server-7.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
sudo apt-get update
sudo apt-get install -y mongodb-org
```

2. **Configure MongoDB:**
```bash
sudo systemctl start mongod
sudo systemctl enable mongod
```

3. **Create admin user:**
```bash
mongosh
use admin
db.createUser({
  user: "admin",
  pwd: "secure_password",
  roles: ["userAdminAnyDatabase", "dbAdminAnyDatabase", "readWriteAnyDatabase"]
})
```

### Monitoring and Logging

#### Application Monitoring

1. **Health check endpoint:**
```
GET /health
```

2. **Monitoring tools:**
- PM2 for process management
- Winston for logging
- New Relic/DataDog for APM

#### Log Management

1. **Configure log rotation:**
```bash
sudo nano /etc/logrotate.d/employee-rating
```

2. **Log rotation config:**
```
/var/log/employee-rating/*.log {
    daily
    missingok
    rotate 52
    compress
    notifempty
    create 644 www-data www-data
    postrotate
        systemctl reload nginx
    endscript
}
```

### Backup Strategy

#### Database Backup

1. **Automated backup script:**
```bash
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/mongodb"
mkdir -p $BACKUP_DIR

mongodump --uri="mongodb://user:pass@host:port/database" --out="$BACKUP_DIR/backup_$DATE"
tar -czf "$BACKUP_DIR/backup_$DATE.tar.gz" "$BACKUP_DIR/backup_$DATE"
rm -rf "$BACKUP_DIR/backup_$DATE"

# Keep only last 30 days
find $BACKUP_DIR -name "backup_*.tar.gz" -mtime +30 -delete
```

2. **Schedule with cron:**
```bash
0 2 * * * /path/to/backup-script.sh
```

### Performance Optimization

#### Backend Optimization

1. **Enable compression:**
```javascript
app.use(compression());
```

2. **Implement caching:**
- Redis for session storage
- Memory cache for frequently accessed data

3. **Database optimization:**
- Create indexes for frequently queried fields
- Use connection pooling

#### Frontend Optimization

1. **Enable Gzip compression in Nginx**
2. **Implement CDN for static assets**
3. **Use lazy loading for components**
4. **Optimize bundle size**

### Security Hardening

1. **Firewall configuration:**
```bash
sudo ufw allow ssh
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable
```

2. **Regular security updates:**
```bash
sudo apt update && sudo apt upgrade -y
```

3. **Security headers:**
- HSTS
- CSP
- X-Frame-Options
- X-Content-Type-Options

### Troubleshooting

#### Common Issues

1. **Database connection failed:**
- Check MongoDB service status
- Verify connection string
- Check network connectivity

2. **Frontend not loading:**
- Check Nginx configuration
- Verify file permissions
- Check browser console for errors

3. **API requests failing:**
- Check backend logs
- Verify JWT token
- Check CORS configuration

#### Health Checks

```bash
# Check service status
docker-compose -f docker-compose.prod.yml ps

# Check logs
docker-compose -f docker-compose.prod.yml logs backend
docker-compose -f docker-compose.prod.yml logs frontend

# Test API health
curl -f http://localhost:5000/health
```

### Scaling Considerations

1. **Horizontal scaling:**
- Load balancer configuration
- Multiple backend instances
- Database read replicas

2. **Vertical scaling:**
- Increase server resources
- Optimize database queries
- Implement caching layers
