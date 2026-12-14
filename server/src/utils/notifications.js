const Notification = require('../models/Notification');
const { User } = require('../models/User');
const { sendEmail } = require('./email');

async function notifyUser({ userId, message, type = 'SYSTEM', meta = {}, sendEmailAlert = false }) {
  if (!userId) return null;
  const notification = await Notification.create({
    user: userId,
    message,
    type,
    meta,
  });

  if (sendEmailAlert) {
    const user = await User.findById(userId).select('email name');
    if (user?.email) {
      await sendEmail({
        to: user.email,
        subject: `NeerLink Alert: ${type.replace('_', ' ')}`,
        text: message,
      });
    }
  }

  return notification;
}

module.exports = { notifyUser };
