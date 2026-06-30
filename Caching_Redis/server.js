import express from "express";
import { createClient } from "redis";

const app = express();

// Redis Client
const redisClient = createClient();

redisClient.on("error", (err) => {
    console.log("Redis Error:", err);
});

// Connect Redis
await redisClient.connect();

console.log("Redis Connected");

// Fake Database
const products = [
    {
        id: 1,
        name: "Laptop",
        price: 1000
    },
    {
        id: 2,
        name: "Mouse",
        price: 30
    },
    {
        id: 3,
        name: "Keyboard",
        price: 50
    }
];

// API

app.get("/products", async (req, res) => {

    // Check cache first

    const cachedProducts = await redisClient.get("products");

    if (cachedProducts) {

        console.log("Data from Redis");

        return res.json(JSON.parse(cachedProducts));

    }

    console.log("Data from Database");

    // Simulate Database Delay

    await new Promise(resolve => setTimeout(resolve, 3000));

    // Save in Redis

    await redisClient.set(
        "products",
        JSON.stringify(products)
    );

    res.json(products);

});

app.listen(3000, () => {
    console.log("Server Running");
});