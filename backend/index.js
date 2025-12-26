// Entry point for Cloud Functions
const loginHandler = require('./robinhood-login');
const balanceHandler = require('./robinhood-balance');

exports.robinhoodLogin = loginHandler.robinhoodLogin;
exports.getRobinhoodBalance = balanceHandler.getRobinhoodBalance;
