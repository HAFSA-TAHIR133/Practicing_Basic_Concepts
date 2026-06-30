import express from "express";
import http from "http";
import {Server} from "socket.io";

const app = express();
app.use(express.json());

const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: "*"
    }
});

// Store notifications
let notifications = [];

// Socket Connection
io.on("connection", (socket) => {

    console.log("Client Connected:", socket.id);

    socket.on("disconnect", () => {
        console.log("Client Disconnected");
    });

});

// REST API
app.post("/notification", (req, res) => {

    const { title, message } = req.body;

    const notification = {
        id: notifications.length + 1,
        title,
        message
    };

    notifications.push(notification);

    // Send notification to all connected clients
    io.emit("newNotification", notification);

    res.status(201).json({
        success: true,
        notification
    });

});

// Get notifications

app.get("/notifications", (req, res) => {

    res.json(notifications);

});

server.listen(3000, () => {
    console.log("Server Running at port 3000");
});