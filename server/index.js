require('dotenv').config();

if (process.env.NODE_ENV !== 'test') {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 32) {
    console.error('FATAL: JWT_SECRET must be set and at least 32 characters long.');
    process.exit(1);
  }
}
const express = require('express');
const cookieParser = require('cookie-parser');
const authRoutes = require('./routes/auth');
const applicationRoutes = require('./routes/applicationRoute');
const { errorMiddleware } = require('./middleware/errorMiddleware');
const { connectDB } = require('./config/db');
const { initUsersTable } = require('./config/pg');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', authRoutes);
app.use('/api/applications', applicationRoutes);

app.use(errorMiddleware);

app.get('/', (req, res) => {
    res.send('JobTrack API is running');
});

const startServer = async () => {
    try {
        await connectDB();
        await initUsersTable();

        app.listen(PORT, () => {
            console.log(`Server is successfully running on http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Failed to start the application server:', error.message);
        process.exit(1);
    }
};

// Only start the server when not in test mode
if (process.env.NODE_ENV !== 'test') {
    startServer();
}

module.exports = app;
