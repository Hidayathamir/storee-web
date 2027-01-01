const TEXTS: Record<string, string> = {
  'cart changed during checkout':
    'Your cart changed. Look at it again, then order.',
  'cart item unavailable': 'A product in your cart is not for sale any more.',
  'category has children': 'This category has other categories in it.',
  'category has products': 'This category still has products.',
  'chat is blocked': 'You cannot write to this person.',
  'current password is required': 'Fill in your current password.',
  'email is not verified':
    'Your email is not verified yet. Open the link in the email that we sent you.',
  'flash price must be below regular price':
    'The flash price must be lower than the normal price.',
  'flash stock exceeds variant stock':
    'The flash stock is more than the stock of the product.',
  'insufficient stock': 'There is not enough stock.',
  'invalid credentials': 'The username or password is wrong.',
  'invalid current password': 'Your current password is wrong.',
  'invalid payment token': 'This payment is not valid. Try to pay again.',
  'open report exists': 'You already reported this. An admin will read it.',
  'order cannot be cancelled': 'This order cannot be cancelled any more.',
  'order cannot be completed': 'This order cannot be completed now.',
  'order cannot be paid': 'This order cannot be paid any more.',
  'order cannot be returned': 'This order cannot be returned now.',
  'order cannot be shipped': 'This order cannot be shipped now.',
  'order changed': 'The order changed. Look at it again.',
  'order expired': 'The time to pay this order is over. Order again.',
  'order is too heavy': 'This order is too heavy to send.',
  'only the owning seller may do this':
    'Only the shop of this order can do this.',
  'recipient is not a shop or a customer':
    'You can only write to a shop or to your customers.',
  'voucher already redeemed':
    'Buyers used this voucher, so only the limit and the end can change.',
  'voucher code is taken':
    'Another voucher on Storee has this code. Choose a different one.',
  'voucher not started': 'This voucher does not work yet.',
  'voucher no longer available': 'This voucher is used up.',
  'registration conflict':
    'This username or email cannot be used. Try another one, or log in.',
  'image size out of range': 'The photo is too large or too small.',
  'payment changed': 'The payment changed. Load the page again.',
  'shipment changed': 'The delivery changed. Load the page again.',
  'stock changed': 'The stock changed. Look at it again.',
  'flash sale stock changed': 'The flash sale stock changed. Look at it again.',
  'user was modified concurrently':
    'Your profile changed in the meantime. Load the page again.',
  'token has been revoked': 'Log in again to do this.',
  'duplicate flash sale variant': 'This product is already in the flash sale.',
  'duplicate variant option name': 'Use each option name only one time.',
  'price changed during checkout':
    'The price changed. Look at the new total, then order again.',
  'product image url invalid': 'This photo cannot be used. Upload it again.',
  'product images exceed limit': 'This product has too many photos.',
  'only an admin may do this': 'Only an admin can do this.',
  'admin access required': 'Only an admin can do this.',
  'only buyers with a completed order may review this product':
    'You can write a review after you receive the product.',
  'cannot follow yourself': 'You cannot follow your own shop.',
};

const BY_STATUS: Record<number, string> = {
  400: 'Something in the form is not right. Check it and try again.',
  401: 'Log in again to do this.',
  403: 'You are not allowed to do this.',
  404: 'We cannot find this.',
  409: 'This already exists, or it changed. Load the page again.',
  413: 'The file is too large.',
  429: 'Too many tries. Wait a moment, then try again.',
};

// The reason these texts are ignored is because they are the names of HTTP errors, and a user does not know them.
const HTTP_NAMES =
  /^(bad request|unauthorized|forbidden|not found|conflict|request entity too large|too many requests|internal server error|bad gateway|service unavailable|gateway timeout|request failed.*)$/i;

const waitText = (seconds: number) => {
  const [count, unit] =
    seconds > 90 ? [Math.ceil(seconds / 60), 'minute'] : [seconds, 'second'];
  return `Too many tries. Try again in ${count} ${unit}${count === 1 ? '' : 's'}.`;
};

export const errorText = (
  message?: string,
  status?: number,
  retryAfter?: string,
) => {
  if (!status) return 'We cannot reach Storee. Check your internet connection.';
  if (status >= 500) return 'Storee has a problem. Try again in a moment.';
  // The reason the text of the API is not used here is because it does not say how long to wait.
  if (status === 429) {
    const seconds = Math.ceil(Number(retryAfter));
    return seconds > 0 ? waitText(seconds) : BY_STATUS[429];
  }
  if (!message || HTTP_NAMES.test(message))
    return BY_STATUS[status] ?? 'Try again.';
  const known = TEXTS[message.toLowerCase()];
  if (known) return known;
  const text = message.charAt(0).toUpperCase() + message.slice(1);
  return /[.!?]$/.test(text) ? text : `${text}.`;
};
