import { getApiBaseUrl } from '@/store/useEnvStore';

const getBaseUrl = () => getApiBaseUrl();

export const ENDPOINTS = {
  get REGISTER() { return `${getBaseUrl()}/api/register-with-role`; },

  get RESENDOTP() { return `${getBaseUrl()}/api/resend-register-otp`; },
  get VERIFY_OTP() { return `${getBaseUrl()}/api/verify-register-otp`; },
  get LOGIN() { return `${getBaseUrl()}/api/login`; },
  get FORGOT_SEND_OTP() { return `${getBaseUrl()}/api/auth/forgot-password`; },
  get FORGOT_RESEND_OTP() { return `${getBaseUrl()}/api/auth/resend-reset-otp`; },
  get FORGOT_VERIFY_OTP() { return `${getBaseUrl()}/api/auth/verify-otp`; },
  get FORGOT_SET_PASSWORD() { return `${getBaseUrl()}/api/auth/reset-password`; },
  get GOOGLE_SIGNUP() { return `${getBaseUrl()}/api/client/google`; },
  get FACEBOOK_SIGNUP() { return `${getBaseUrl()}/api/client/facebook`; },
  get CLIENT_SEND_OTP() { return `${getBaseUrl()}/api/pending-client/send-otp`; },

  // Basic Details
  get BASIC_DETAILS() { return `${getBaseUrl()}/api/pending-client/basic-info`; },
  get BODY_INFO() { return `${getBaseUrl()}/api/pending-client/body-info`; },
  get LOCATION() { return `${getBaseUrl()}/api/pending-client/location`; },
  get SELFIE() { return `${getBaseUrl()}/api/pending-client/selfie`; },
  get GOVERNMENT_ID() { return `${getBaseUrl()}/api/pending-client/government-id`; },
  get VERIFY_PENDING_CLIENT() { return `${getBaseUrl()}/api/pending-client/verify`; },
  get CHECK_STEP() { return `${getBaseUrl()}/api/pending-client/me`; },
  get CLIENT_VERIFY_OTP() { return `${getBaseUrl()}/api/pending-client/verify-otp`; },
  get CLIENT_RESEND_OTP() { return `${getBaseUrl()}/api/pending-client/resend-otp`; },

  // Clubs & Search
  get SEARCH_CLUBS() { return `${getBaseUrl()}/api/club-owners/search`; },
  get GET_CLUB_DETAIL() { return `${getBaseUrl()}/api/club-owners/client`; },
  get OUTDOOR_MEMBERSHIP_PLANS() { return `${getBaseUrl()}/api/outdoor-membership-plans`; },
  // get MEMBERSHIP_CHECKOUT_BUY() { return `${getBaseUrl()}/api/membership-checkout/buy`; },
  get MEMBERSHIP_CHECKOUT_BUY() { return `${getBaseUrl()}/api/membership-checkout/mock-buy`; },
  get GET_QR() { return `${getBaseUrl()}/api/client-details/me/qr`; },
  get CLIENT_SUBSCRIPTIONS() { return `${getBaseUrl()}/api/client-details/me/subscriptions`; },
  get GYM_TRIALS() { return `${getBaseUrl()}/api/gym-trials`; },
  get MY_TRIALS() { return `${getBaseUrl()}/api/client/my-trials`; },
  CANCEL_TRIAL: (docId: string | number) => `${getBaseUrl()}/api/client/my-trials/${docId}/cancel`,
  RESCHEDULE_TRIAL: (docId: string | number) => `${getBaseUrl()}/api/client/my-trials/${docId}/reschedule`,

  // Notifications
  get REGISTER_DEVICE_TOKEN() { return `${getBaseUrl()}/api/device-tokens/register`; },
  get UNREGISTER_DEVICE_TOKEN() { return `${getBaseUrl()}/api/device-tokens/unregister`; },

  // Favorites
  get FAVORITES() { return `${getBaseUrl()}/api/client-detail/favorites`; },
  get FAVORITES_REMOVE() { return `${getBaseUrl()}/api/client-detail/favorites/remove`; },

  // Visits & Check-ins
  get MY_CHECKINS() { return `${getBaseUrl()}/api/client/my-checkins`; },

  // Offline / Existing Member Invite & Claim
  get OFFLINE_MEMBER_SEND_OTP() { return `${getBaseUrl()}/api/send-otp`; },
  get OFFLINE_MEMBER_VERIFY_OTP() { return `${getBaseUrl()}/api/verify-otp`; },
  CLAIM_MEMBERSHIP: (docId: string | number) => `${getBaseUrl()}/api/client/claim-membership/${docId}`,

  // Pay at Gym
  get PAY_AT_GYM() { return `${getBaseUrl()}/api/client/pay-at-gym`; },
  CANCEL_PAY_AT_GYM: (docId: string | number) => `${getBaseUrl()}/api/client/pay-at-gym/${docId}/cancel`,
  get CLIENT_PENDING_APPROVALS() { return `${getBaseUrl()}/api/client/pending-approvals`; },

  // Client Payout & Invoices
  CLIENT_PAYOUT_MEMBERSHIP: (membershipId: string) =>
    `${getBaseUrl()}/api/client/payout/memberships/${encodeURIComponent(membershipId)}`,
  CLIENT_PAYOUT_INVOICE_DOWNLOAD: (invoiceId: string) =>
    `${getBaseUrl()}/api/client/payout/invoices/${encodeURIComponent(invoiceId)}/download`,
};
