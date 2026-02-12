const cron = require('node-cron');
const db = require('../db');
const { broadcastOfferAlert } = require('../utils/notifier');

const initScheduler = () => {
    // Run every day at midnight: '0 0 * * *'
    cron.schedule('0 0 * * *', async () => {
        console.log('Running daily offer expiration check...');
        try {
            // Find offers that expired yesterday
            const [offers] = await db.query(
                `SELECT * FROM offers 
                 WHERE end_date < CURDATE() 
                 AND end_date >= DATE_SUB(CURDATE(), INTERVAL 1 DAY)`
            );

            for (const offer of offers) {
                await broadcastOfferAlert(offer, 'expired');
            }
        } catch (err) {
            console.error('Error in offer expiration scheduler:', err);
        }
    });

    console.log('Scheduler initialized.');
};

module.exports = initScheduler;
