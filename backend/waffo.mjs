import { WaffoPancake } from "@waffo/pancake-ts";

export function paymentEnv(env) {
  const production = env.SHIPSITE_ENVIRONMENT === "production";
  const merchantId = production ? env.PAYMENT_MERCHANT_ID : env.PAYMENT_TEST_MERCHANT_ID;
  const privateKey = production ? env.PAYMENT_PRIVATE_KEY : env.PAYMENT_TEST_PRIVATE_KEY;
  return { production, ready: Boolean(merchantId && privateKey && env.WAFFO_STORE_ID), merchantId, privateKey };
}

export function waffo(env, transport) {
  const e = paymentEnv(env);
  if (!e.ready) return null;
  return new WaffoPancake({ merchantId: e.merchantId, privateKey: e.privateKey, fetch: transport });
}
