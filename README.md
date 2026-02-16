# Digitnes Local Sync

## Local Setup:

1. Install Mongodb and ensure it's running on your machine.
2. Clone the repository and navigate to the project directory.
3. Install server dependencies: `npm install` in the `server` folder.
4. Install client dependencies: `npm install` in the `client` folder.
5. Open your terminal (Command Prompt / PowerShell) as Administrator.

Install PM2 globally:

```
npm install -g pm2
```

6. Navigate to your server folder.

RUN this command to start the server with PM2:

```
pm2 start index.js --name digitnes-localsync
```

7. The server should now be running in the background. You can access the client interface by opening your browser and navigating to `http://<your-ip-address>:5000`.

- Stop the server: `pm2 stop digitnes-localsync`
- Restart the server: `pm2 restart digitnes-localsync`
- View Logs (if something breaks): `pm2 logs digitnes-localsync`
- Monitor Status: `pm2 monit`
