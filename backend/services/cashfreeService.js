const {Cashfree}=require("cashfree-pg");
let client;
function getClient(){
  if(!process.env.CASHFREE_CLIENT_ID||!process.env.CASHFREE_CLIENT_SECRET){
    const err=new Error("Cashfree credentials are not configured");err.status=503;throw err;
  }
  if(!client)client=new Cashfree(process.env.CASHFREE_ENV==="PRODUCTION"?Cashfree.PRODUCTION:Cashfree.SANDBOX,process.env.CASHFREE_CLIENT_ID,process.env.CASHFREE_CLIENT_SECRET);
  return client;
}
async function createOrder(request){getClient();return (await Cashfree.PGCreateOrder(request)).data;}
async function fetchOrder(orderId){getClient();return (await Cashfree.PGFetchOrder(orderId)).data;}
module.exports={createOrder,fetchOrder};