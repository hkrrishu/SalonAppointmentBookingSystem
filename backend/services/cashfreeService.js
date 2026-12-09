const {
  Cashfree,
  CFEnvironment
} = require("cashfree-pg");
let client;

function getClient() {
  if (!process.env.CASHFREE_CLIENT_ID || !process.env.CASHFREE_CLIENT_SECRET) {
    const error = new Error("Cashfree credentials are not configured");
    error.status = 503;
    throw error;
  }
  if (!client) {
    const environment = process.env.CASHFREE_ENV === "PRODUCTION" ? CFEnvironment.PRODUCTION : CFEnvironment
      .SANDBOX;
    client = new Cashfree(environment, process.env.CASHFREE_CLIENT_ID, process.env.CASHFREE_CLIENT_SECRET);
  }
  return client;
}
async function createOrder(request) {
  const response = await getClient().PGCreateOrder(request);
  return response.data;
}
async function fetchOrder(orderId) {
  const response = await getClient().PGFetchOrder(orderId);
  return response.data;
}
async function createRefund(orderId, request) {
  const response = await getClient().PGOrderCreateRefund(orderId, request);
  return response.data;
}

async function fetchRefund(orderId, refundId) {
  const response = await getClient().PGOrderFetchRefund(orderId, refundId);
  return response.data;
}

module.exports = {
  createOrder,
  fetchOrder,
  createRefund,
  fetchRefund
};