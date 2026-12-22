
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const db = require('./db');

const app = express();

app.use(cors());
app.use(express.json());

// Verify login token
const verifyToken = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Please login first' });
    }

    try {
        const token = authHeader.split(' ')[1];
        req.user = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch (error) {
        return res.status(401).json({ message: 'Invalid or expired token' });
    }
};

// Allow admin only
const verifyAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({
            message: 'Admin access only'
        });
    }

    next();
};

// Home
app.get('/', (req, res) => {
    res.send('Event Management System Backend is Running!');
});

// Test database
app.get('/api/test-db', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT 1 AS result');
        res.json({
            message: 'MySQL Connected Successfully!',
            data: rows
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Database Connection Failed' });
    }
});

// Get events
app.get('/api/events', async (req, res) => {
    try {
        const [events] = await db.query(
            'SELECT * FROM events ORDER BY event_date ASC'
        );

        res.json({
            message: 'Events fetched successfully!',
            data: events
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error fetching events' });
    }
});

// Register
app.post('/api/register', async (req, res) => {
    try {
        let { name, email, password } = req.body;

        if (
            typeof name !== 'string' ||
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            !name.trim() ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: 'Please enter all fields correctly'
            });
        }

        name = name.trim();
        email = email.trim().toLowerCase();

        if (password.length < 6) {
            return res.status(400).json({
                message: 'Password must contain at least 6 characters'
            });
        }

        const [existing] = await db.query(
            'SELECT user_id FROM users WHERE email = ?',
            [email]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                message: 'Email already registered'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await db.query(
            'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
            [name, email, hashedPassword]
        );

        res.status(201).json({
            message: 'Registration successful!'
        });
    } catch (error) {
        console.error('Registration Error:', error);
        res.status(500).json({ message: 'Registration failed' });
    }
});

// Login
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: 'Please enter email and password'
            });
        }

        const [users] = await db.query(
            'SELECT user_id, name, email, password, role FROM users WHERE email = ?',
            [email.trim().toLowerCase()]
        );

        if (users.length === 0) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        const user = users[0];
        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        const token = jwt.sign(
            {
                user_id: user.user_id,
                email: user.email,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        res.json({
            message: 'Login successful!',
            token,
            user: {
                user_id: user.user_id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        console.error('Login Error:', error);
        res.status(500).json({ message: 'Login failed' });
    }
});

// Create event - Admin only
app.post('/api/admin/events', verifyToken, verifyAdmin, async (req, res) => {
    try {
        const {
            title,
            description,
            category,
            event_date,
            event_time,
            venue,
            ticket_price,
            available_tickets
        } = req.body;

        if (
            !title?.trim() ||
            !description?.trim() ||
            !category?.trim() ||
            !event_date ||
            !event_time ||
            !venue?.trim() ||
            ticket_price === '' ||
            available_tickets === ''
        ) {
            return res.status(400).json({
                message: 'Please fill all event fields'
            });
        }

        const price = Number(ticket_price);
        const tickets = Number(available_tickets);

        if (
            !Number.isFinite(price) ||
            price < 0 ||
            !Number.isInteger(tickets) ||
            tickets < 0
        ) {
            return res.status(400).json({
                message: 'Enter a valid ticket price and ticket quantity'
            });
        }

        const [result] = await db.query(
            `INSERT INTO events
            (title, description, category, event_date, event_time,
             venue, ticket_price, available_tickets)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                title.trim(),
                description.trim(),
                category.trim(),
                event_date,
                event_time,
                venue.trim(),
                price,
                tickets
            ]
        );

        res.status(201).json({
            message: 'Event created successfully!',
            event_id: result.insertId
        });
    } catch (error) {
        console.error('Create Event Error:', error);
        res.status(500).json({ message: 'Unable to create event' });
    }
});

// Update event - Admin only
app.put('/api/admin/events/:id', verifyToken, verifyAdmin, async (req, res) => {
    try {
        const eventId = Number(req.params.id);

        if (!Number.isInteger(eventId) || eventId < 1) {
            return res.status(400).json({ message: 'Invalid event ID' });
        }

        const {
            title,
            description,
            category,
            event_date,
            event_time,
            venue,
            ticket_price,
            available_tickets
        } = req.body;

        const price = Number(ticket_price);
        const tickets = Number(available_tickets);

        if (
            !title?.trim() ||
            !description?.trim() ||
            !category?.trim() ||
            !event_date ||
            !event_time ||
            !venue?.trim() ||
            !Number.isFinite(price) ||
            price < 0 ||
            !Number.isInteger(tickets) ||
            tickets < 0
        ) {
            return res.status(400).json({
                message: 'Please enter valid event details'
            });
        }

        const [result] = await db.query(
            `UPDATE events SET
            title = ?, description = ?, category = ?,
            event_date = ?, event_time = ?, venue = ?,
            ticket_price = ?, available_tickets = ?
            WHERE event_id = ?`,
            [
                title.trim(),
                description.trim(),
                category.trim(),
                event_date,
                event_time,
                venue.trim(),
                price,
                tickets,
                eventId
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Event not found' });
        }

        res.json({ message: 'Event updated successfully!' });
    } catch (error) {
        console.error('Update Event Error:', error);
        res.status(500).json({ message: 'Unable to update event' });
    }
});

// Delete event - Admin only
app.delete('/api/admin/events/:id', verifyToken, verifyAdmin, async (req, res) => {
    try {
        const eventId = Number(req.params.id);

        if (!Number.isInteger(eventId) || eventId < 1) {
            return res.status(400).json({ message: 'Invalid event ID' });
        }

        const [bookings] = await db.query(
            'SELECT booking_id FROM bookings WHERE event_id = ? LIMIT 1',
            [eventId]
        );

        if (bookings.length > 0) {
            return res.status(409).json({
                message: 'This event has bookings and cannot be deleted.'
            });
        }

        const [result] = await db.query(
            'DELETE FROM events WHERE event_id = ?',
            [eventId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Event not found' });
        }

        res.json({ message: 'Event deleted successfully!' });
    } catch (error) {
        console.error('Delete Event Error:', error);
        res.status(500).json({ message: 'Unable to delete event' });
    }
});

// Create booking
app.post('/api/bookings', verifyToken, async (req, res) => {
    let connection;

    try {
        const eventId = Number(req.body.event_id);
        const quantity = Number(req.body.ticket_quantity);

        if (
            !Number.isInteger(eventId) ||
            eventId < 1 ||
            !Number.isInteger(quantity) ||
            quantity < 1
        ) {
            return res.status(400).json({
                message: 'Invalid event or ticket quantity'
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        const [events] = await connection.query(
            'SELECT event_id, ticket_price, available_tickets FROM events WHERE event_id = ? FOR UPDATE',
            [eventId]
        );

        if (events.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'Event not found' });
        }

        const event = events[0];

        if (Number(event.available_tickets) < quantity) {
            await connection.rollback();
            return res.status(400).json({
                message: 'Not enough tickets available'
            });
        }

        const totalAmount = Number(event.ticket_price) * quantity;

        const [booking] = await connection.query(
            `INSERT INTO bookings
            (user_id, event_id, ticket_quantity, total_amount,
             booking_status, booking_date)
             VALUES (?, ?, ?, ?, ?, NOW())`,
            [
                req.user.user_id,
                eventId,
                quantity,
                totalAmount,
                'Confirmed'
            ]
        );

        await connection.query(
            'UPDATE events SET available_tickets = available_tickets - ? WHERE event_id = ?',
            [quantity, eventId]
        );

        await connection.commit();

        res.status(201).json({
            message: 'Tickets booked successfully!',
            booking_id: booking.insertId
        });
    } catch (error) {
        if (connection) await connection.rollback();

        console.error('Booking Error:', error);
        res.status(500).json({ message: 'Booking failed' });
    } finally {
        if (connection) connection.release();
    }
});

// Get my bookings
app.get('/api/bookings', verifyToken, async (req, res) => {
    try {
        const [bookings] = await db.query(
            `SELECT b.booking_id, b.ticket_quantity, b.total_amount,
                    b.booking_status, b.booking_date,
                    e.title, e.event_date, e.venue
             FROM bookings b
             INNER JOIN events e ON b.event_id = e.event_id
             WHERE b.user_id = ?
             ORDER BY b.booking_date DESC`,
            [req.user.user_id]
        );

        res.json({
            message: 'Bookings fetched successfully!',
            data: bookings
        });
    } catch (error) {
        console.error('Fetch Bookings Error:', error);
        res.status(500).json({ message: 'Unable to fetch bookings' });
    }
});

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
