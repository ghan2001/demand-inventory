const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const initScheduler = require('./cron/scheduler');

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json({ limit: '1mb' }));
app.use(bodyParser.urlencoded({ limit: '1mb', extended: true }));

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const categoryRoutes = require('./routes/categories');
const predictionRoutes = require('./routes/prediction');
const salesRoutes = require('./routes/sales');
const inventoryRoutes = require('./routes/inventory');
const productsRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');
const rolesRoutes = require('./routes/roles');
const permissionsRoutes = require('./routes/permissions');
const statsRoutes = require('./routes/stats');
const paymentRoutes = require('./routes/payments');
const offerRoutes = require('./routes/offers');

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/prediction', predictionRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/roles', rolesRoutes);
app.use('/api/permissions', permissionsRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/offers', offerRoutes);

// Basic Server Start
app.get('/', (req, res) => {
    res.send('Inventory Demand API is running successfully');
});

app.listen(port, () => {
    console.log(`Server running on port ${port}`);
    initScheduler();
});
