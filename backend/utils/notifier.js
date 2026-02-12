const axios = require('axios');
const db = require('../db');

const WEBHOOK_URL = 'https://hbn8n.projectspreview.net/webhook/low-stock-reminder';
const DEFAULT_RECIPIENT = 'gp841187@gmail.com';
const CRITICAL_THRESHOLD = 5; // Based on user request "value below 5"

/**
 * Sends a low stock alert to the configured webhook.
 * @param {Object} product - Product details (name, sku, current_quantity)
 */
const sendLowStockAlert = async (product) => {
    try {
        const payload = {
            "alert_message": `${product.name} Quantity  is low this Stock minimum Quantity is required ${CRITICAL_THRESHOLD} Please Fill quantity current Quantity is ${product.current_quantity}`,
            "send_subject": "Low Quantity alert",
            "product_name": product.name,
            "system_code": "GMAIL",
            "send_to": DEFAULT_RECIPIENT,
            "Quantity": `${product.current_quantity} pc`,
            "minimun_required_quantity": `${CRITICAL_THRESHOLD}pc`,
            "stock_name": "Stock AB",
            "telegram_user_name": "ghanshyam2001",
            "call_by": "ghanshyam"
        };

        console.log(`Sending low stock alert for ${product.name} (Qty: ${product.current_quantity})...`);
        const response = await axios.get(WEBHOOK_URL, {
            params: {
                ...payload,
                data: JSON.stringify(payload) // Support JSON formatter nodes
            }
        });
        console.log('Webhook response:', response.data);
    } catch (error) {
        console.error('Failed to send low stock alert:', error.response?.data || error.message);
    }
};

/**
 * Checks if stock is below threshold and sends alert if necessary.
 * @param {number} currentQuantity 
 * @param {Object} productDetails 
 */
const checkAndNotifyLowStock = (currentQuantity, productDetails) => {
    if (currentQuantity < CRITICAL_THRESHOLD) {
        sendLowStockAlert({
            ...productDetails,
            current_quantity: currentQuantity
        });
    }
};

/**
 * Sends an offer alert (New or Expired) to the webhook.
 * @param {Object} offer - Offer details
 * @param {string} type - 'added' or 'expired'
 */
const sendOfferAlert = async (offer, type, recipientEmail = DEFAULT_RECIPIENT) => {
    try {
        const isNew = type === 'added';
        const isUpdated = type === 'updated';
        const subject = isNew ? "New Offer Alert" : (isUpdated ? "Offer Updated Alert" : "Offer Expiration Alert");

        let message = `Offer Expired: ${offer.name}. This offer is no longer valid.`;
        if (isNew || isUpdated) {
            const prefix = isNew ? "New Offer Added" : "Offer Updated";
            message = `${prefix}: ${offer.name}. ${offer.description}. Discount: ${offer.discount_value} (${offer.discount_type}). Ends: ${offer.end_date} minimum shopping ${offer.min_amount} offer applies from ${offer.start_date}`;
        }

        const payload = {
            "alert_message": message,
            "send_subject": subject,
            "offer_name": offer.name,
            "system_code": "GMAIL",
            "send_to": recipientEmail,
            "discount_value": `${offer.discount_value}`,
            "discount_type": offer.discount_type,
            "telegram_user_name": "ghanshyam2001",
            "call_by": "ghanshyam"
        };

        console.log(`Sending offer alert (${type}) for ${offer.name} to ${recipientEmail}...`);
        const response = await axios.get(WEBHOOK_URL, {
            params: {
                ...payload,
                data: JSON.stringify(payload)
            }
        });
        console.log('Webhook response:', response.data);
    } catch (error) {
        console.error('Failed to send offer alert:', error.response?.data || error.message);
    }
};

/**
 * Broadcasts offer alert to all users with 'customer' role.
 */
const broadcastOfferAlert = async (offer, type) => {
    try {
        console.log("Broadcasting offer alert...");
        const [users] = await db.query("SELECT email FROM users WHERE role = 'customer'");

        if (users.length === 0) {
            console.log("No customers found to notify.");
            return;
        }

        console.log(`Found ${users.length} customers. Sending alerts...`);
        for (const user of users) {
            if (user.email) {
                await sendOfferAlert(offer, type, user.email);
            }
        }
    } catch (err) {
        console.error("Error broadcasting offer alert:", err);
    }
};

module.exports = { sendLowStockAlert, checkAndNotifyLowStock, sendOfferAlert, broadcastOfferAlert, CRITICAL_THRESHOLD };
