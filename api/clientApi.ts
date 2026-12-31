/* eslint-disable @typescript-eslint/no-unused-vars */
import { useAuthStore } from '@/store/useAuthStore';
import apiInstance from './apiInstance';
import { ENDPOINTS } from './endpoint';
import { getApiBaseUrl } from '@/store/useEnvStore';

export const clientBasicDetails = async (
  name: string,
  email: string,
  phoneNumber: string,
  gender?: string
) => {
  try {
    const response = await apiInstance.post(ENDPOINTS.BASIC_DETAILS, {
      name,
      email,
      phoneNumber,
      gender,
    });
    // console.log(response.data);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const clientBodyInfo = async (height: string, weight: string, date_of_birth: string) => {
  try {
    const response = await apiInstance.post(ENDPOINTS.BODY_INFO, {
      height,
      weight,
      date_of_birth,
    });
    // console.log(response.data);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const clientLocation = async (latitude: string, longitude: string) => {
  try {
    const response = await apiInstance.post(ENDPOINTS.LOCATION, {
      latitude,
      longitude,
    });
    // console.log(response.data);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const clientSelfie = async (image: string) => {
  try {
    const formData = new FormData();
    const filename = image.split('/').pop() || 'selfie.jpg';
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : 'image/jpeg';

    formData.append('selfieUpload', {
      uri: image,
      name: filename,
      type,
    } as any);

    const response = await apiInstance.post(ENDPOINTS.SELFIE, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    // console.log(response.data);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const clientGovId = async (image: string) => {
  try {
    const formData = new FormData();
    const filename = image.split('/').pop() || 'governmentId.jpg';
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : 'image/jpeg';

    formData.append('governmentId', {
      uri: image,
      name: filename,
      type,
    } as any);

    const response = await apiInstance.post(ENDPOINTS.GOVERNMENT_ID, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    // console.log(response.data);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const clientSubmit = async () => {
  try {
    const response = await apiInstance.post(ENDPOINTS.VERIFY_PENDING_CLIENT);
    // console.log(response.data);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const checkUserStep = async () => {
  try {
    const response = await apiInstance.get(ENDPOINTS.CHECK_STEP);
    // console.log(response.data, new Date().toISOString());
    return response.data;
  } catch (error) {
    throw error;
  }
};

// Get Qr
export const getQr = async () => {
  try {
    const response = await apiInstance.get(ENDPOINTS.GET_QR);
    return response;
  } catch (error) {
    throw error;
  }
};

// Send Otp for onboarding
export const clientSendOtp = async (identifier?: string) => {
  const url = ENDPOINTS.CLIENT_SEND_OTP;
  try {
    const response = await apiInstance.post(url, { identifier });
    // console.log('✅ Send OTP Success:', response.data);
    return response.data;
  } catch (error) {
    throw error;
  }
};
// Verify OTP for onboarding
export const clientVerifyOtp = async (otp: string, identifier?: string) => {
  const otpStr = otp.toString().trim();
  const url = ENDPOINTS.CLIENT_VERIFY_OTP;

  // console.log(`📡 Trying verify OTP on ${url} with { otp: "${otpStr}" }...`);

  // 1. Try clean { otp } payload
  try {
    const response = await apiInstance.post(url, { otp: otpStr });
    // console.log('✅ Verify OTP Success (clean otp):', response.data);
    return response.data;
  } catch (err: any) {
    // console.log(
    //   '⚠️ Error on client verify-otp ({ otp }):',
    //   err?.response?.status,
    //   JSON.stringify(err?.response?.data || err?.message)
    // );

    // 2. If clean { otp } failed and identifier was provided, try with { otp, identifier }
    if (identifier) {
      try {
        const bodyWithId = { otp: otpStr, identifier };
        // console.log('📡 Retrying verify OTP with identifier:', JSON.stringify(bodyWithId));
        const response = await apiInstance.post(url, bodyWithId);
        // console.log('✅ Verify OTP Success (with identifier):', response.data);
        return response.data;
      } catch (retryErr: any) {
        console.error(
          '⚠️ Error on client verify-otp (with identifier):',
          retryErr?.response?.status,
          JSON.stringify(retryErr?.response?.data || retryErr?.message)
        );
      }
    }

    // 3. Fallback: try with numeric OTP { otp: Number(otpStr) }
    const numericOtp = Number(otpStr);
    if (!isNaN(numericOtp)) {
      try {
        // console.log('📡 Retrying verify OTP with numeric otp:', JSON.stringify({ otp: numericOtp }));
        const response = await apiInstance.post(url, { otp: numericOtp });
        // console.log('✅ Verify OTP Success (numeric):', response.data);
        return response.data;
      } catch (numErr: any) {
        console.error(
          '⚠️ Error on client verify-otp (numeric):',
          numErr?.response?.status,
          JSON.stringify(numErr?.response?.data || numErr?.message)
        );
      }
    }

    throw err;
  }
};

// Resend / Send OTP for onboarding
export const clientResendOtp = async (payload?: {
  identifier?: string;
  phoneNumber?: string;
  email?: string;
}) => {
  const targetIdentifier = payload?.identifier || payload?.phoneNumber || payload?.email || '';

  // console.log('📡 clientResendOtp called with identifier:', targetIdentifier);

  const url = ENDPOINTS.CLIENT_RESEND_OTP;

  // 1. Try with targetIdentifier
  if (targetIdentifier) {
    try {
      const body = {
        identifier: targetIdentifier,
        phoneNumber: payload?.phoneNumber,
        email: payload?.email,
      };
      // console.log(`📡 Trying POST ${url} with:`, JSON.stringify(body));
      const response = await apiInstance.post(url, body);
      // console.log('✅ Resend OTP Success (with identifier):', response.data);
      return response.data;
    } catch (err: any) {
      console.error(
        '⚠️ Error on client resend-otp (with identifier):',
        err?.response?.status,
        JSON.stringify(err?.response?.data)
      );

      // If identifier starts with +, also try without prefix (e.g. 10 digits)
      if (targetIdentifier.startsWith('+')) {
        const rawDigits = targetIdentifier.replace(/\D/g, '').slice(-10);
        try {
          // console.log(`📡 Retrying POST ${url} with raw 10 digits:`, rawDigits);
          const retryResp = await apiInstance.post(url, { identifier: rawDigits });
          // console.log('✅ Resend OTP Success (raw digits):', retryResp.data);
          return retryResp.data;
        } catch (retryErr: any) {
          console.error(
            '⚠️ Error on client resend-otp (raw digits):',
            retryErr?.response?.status,
            JSON.stringify(retryErr?.response?.data)
          );
        }
      }
    }
  }

  // 2. Fallback attempt: empty body {}
  try {
    // console.log(`📡 Trying POST ${url} with empty body {}...`);
    const response = await apiInstance.post(url, {});
    // console.log('✅ Resend OTP Success (empty body):', response.data);
    return response.data;
  } catch (err: any) {
    console.error(
      '❌ Resend OTP Error Detail:',
      err?.response?.status,
      JSON.stringify(err?.response?.data)
    );
    throw err;
  }
};

// Search nearby gyms (club owners)
export const searchNearbyGyms = async (params: {
  city?: string;
  latitude?: number | string;
  longitude?: number | string;
  query?: string;
  radius?: number | string;
  timeSlot?: string | string[];
}) => {
  try {
    const queryParts: string[] = [];
    const hasCity = Boolean(params.city && params.city.trim());

    if (hasCity) {
      queryParts.push(`city=${encodeURIComponent(params.city!.trim())}`);
    } else {
      // Only include coordinates if city is not provided
      if (params.latitude !== undefined && params.latitude !== null && params.latitude !== '') {
        queryParts.push(`latitude=${encodeURIComponent(params.latitude.toString())}`);
      }
      if (params.longitude !== undefined && params.longitude !== null && params.longitude !== '') {
        queryParts.push(`longitude=${encodeURIComponent(params.longitude.toString())}`);
      }
    }

    if (params.radius !== undefined && params.radius !== null && params.radius !== '') {
      queryParts.push(`radius=${encodeURIComponent(params.radius.toString())}`);
    }

    if (params.query && params.query.trim()) {
      queryParts.push(`search=${encodeURIComponent(params.query.trim())}`);
    }

    const timeSlotTokens = Array.isArray(params.timeSlot)
      ? params.timeSlot.map((slot) => String(slot).trim()).filter(Boolean)
      : typeof params.timeSlot === 'string'
        ? params.timeSlot
            .split(',')
            .map((slot) => slot.trim())
            .filter(Boolean)
        : [];

    if (timeSlotTokens.length > 0) {
      queryParts.push(
        `timeSlot=${timeSlotTokens.map((slot) => encodeURIComponent(slot)).join(',')}`
      );
    }

    const queryString = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';
    const url = `${ENDPOINTS.SEARCH_CLUBS}${queryString}`;
    // console.log('📡 Fetching nearby gyms from:', url);

    const response = await apiInstance.get(url);
    // console.log('✅ Nearby gyms fetched successfully from:', url);
    return response?.data ?? [];
  } catch (error: any) {
    if (error?.response?.status === 404 || error?.response?.status === 400) {
      console.error('ℹ️ No clubs found for search criteria (404/400), returning empty list');
      return [];
    }
    console.error('❌ Error fetching nearby gyms:', error?.response?.data || error.message);
    return [];
  }
};

// Get single gym (club owner) detail by ID
export const getGymDetail = async (id: string) => {
  try {
    const url = `${ENDPOINTS.GET_CLUB_DETAIL}/${id}`;
    const response = await apiInstance.get(url);
    console.log(`📋 [RAW GYM TAIL RESPONSE from server for ${id}]:`, response.data.trial);
    return response.data;
  } catch (error) {
    console.error('❌ Error fetching gym detail:', error);
    throw error;
  }
};

// ─── Favorites API ───────────────────────────────────────────────────────────

// 1. Get all client favorites: GET /api/client-detail/favorites
export const getFavorites = async () => {
  try {
    const response = await apiInstance.get(ENDPOINTS.FAVORITES);
    return response.data;
  } catch (error: any) {
    console.error('❌ Error fetching favorites:', error?.response?.data || error.message);
    throw error;
  }
};

// 2. Add gym to favorites: POST /api/client-detail/favorites/{club documentId}
export const addFavorite = async (clubDocumentId: string) => {
  if (!clubDocumentId) {
    throw new Error('Club document ID is required to add favorite');
  }
  const url = `${ENDPOINTS.FAVORITES}/${clubDocumentId}`;
  console.log('📡 Adding favorite at:', url);
  try {
    const response = await apiInstance.post(url);
    console.log('✅ Added to favorites successfully:', response.data);
    return response.data;
  } catch (postErr: any) {
    // If backend only allows PUT, fallback gracefully
    if (postErr?.response?.status === 405) {
      console.log('⚠️ POST returned 405, retrying add favorite with PUT...');
      const putResp = await apiInstance.put(url);
      return putResp.data;
    }
    console.error('❌ Error adding favorite:', postErr?.response?.data || postErr.message);
    throw postErr;
  }
};

// 3. Remove gym from favorites: POST/DELETE /api/client-detail/favorites/remove/{club documentId}
export const removeFavorite = async (clubDocumentId: string) => {
  if (!clubDocumentId) {
    throw new Error('Club document ID is required to remove favorite');
  }
  const url = `${ENDPOINTS.FAVORITES_REMOVE}/${clubDocumentId}`;
  console.log('📡 Removing favorite at:', url);
  try {
    // Try POST first as /remove/:id URL pattern is typical for POST endpoints
    const response = await apiInstance.post(url);
    console.log('✅ Removed from favorites successfully (POST):', response.data);
    return response.data;
  } catch (postErr: any) {
    // If 405 Method Not Allowed or 404, fallback to DELETE
    if (postErr?.response?.status === 405 || postErr?.response?.status === 404) {
      console.log('⚠️ POST returned 405/404, retrying remove favorite with DELETE...');
      try {
        const delResp = await apiInstance.delete(url);
        console.log('✅ Removed from favorites successfully (DELETE):', delResp.data);
        return delResp.data;
      } catch (delErr: any) {
        console.error(
          '❌ Error removing favorite (DELETE):',
          delErr?.response?.data || delErr.message
        );
        throw delErr;
      }
    }
    console.error('❌ Error removing favorite:', postErr?.response?.data || postErr.message);
    throw postErr;
  }
};

// ─── Visits / Check-ins API ────────────────────────────────────────────────

export interface CheckinItem {
  id: number | string;
  documentId: string;
  subscriptionType?: string;
  checkinTime: string;
  checkoutTime?: string | null;
  status: 'checked-out' | 'checked-in' | 'active' | 'open' | 'completed' | string;
  club_name: string;
  club_logo?: string | null;
}

export interface MyCheckinsResponse {
  data: CheckinItem[];
}

// Get user visits / check-ins history: GET /api/client/my-checkins
export const getMyCheckins = async (): Promise<MyCheckinsResponse> => {
  const url = ENDPOINTS.MY_CHECKINS;
  console.log('📡 [clientApi] Fetching my checkins from:', url);
  try {
    const response = await apiInstance.get(url);
    console.log('✅ [clientApi] Checkins fetched:', Array.isArray(response.data?.data) ? response.data.data.length : Array.isArray(response.data) ? response.data.length : response.data);
    return response.data;
  } catch (error: any) {
    // If /api/client/my-checkins returns 404, fallback to /client/my-checkins
    if (error?.response?.status === 404) {
      const fallbackUrl = `${getApiBaseUrl()}/client/my-checkins`;
      console.log('⚠️ Retrying checkins with fallback URL:', fallbackUrl);
      try {
        const res = await apiInstance.get(fallbackUrl);
        return res.data;
      } catch (fallbackErr: any) {
        console.error(
          '❌ Fallback checkins request failed:',
          fallbackErr?.response?.data || fallbackErr.message
        );
        throw fallbackErr;
      }
    }
    console.error('❌ Error fetching checkins:', error?.response?.data || error.message);
    throw error;
  }
};

// ─── Outdoor Membership Plans API ───────────────────────────────────────────

export interface OutdoorPlanItem {
  id?: number | string;
  documentId?: string;
  planName: string;
  price: number;
  monthDuration?: number;
  visitAllowed?: number;
  description?: string | null;
  isActive?: boolean;
  validUpto?: string;
}

export interface OutdoorMembershipClub {
  id: number | string;
  documentId: string;
  clubName: string;
  clubId?: string;
  city?: string;
  address?: string;
  latitude?: string | number;
  longitude?: string | number;
  distance?: number | string;
  distanceUnit?: string;
  club_photos?: { url: string; imageInfo?: string }[];
  services?: string[];
  facilities?: string[];
  holidays?: any[];
  membershipPlans?: OutdoorPlanItem[];
  rating?: number | string;
}

export interface OutdoorMembershipPlansResponse {
  data: OutdoorMembershipClub[];
}

// Fetch outdoor membership plans / partner outdoor clubs: GET /api/outdoor-membership-plans
export const getOutdoorMembershipPlans = async (params?: {
  latitude?: number | string;
  longitude?: number | string;
  city?: string;
  radius?: number | string;
  search?: string;
}): Promise<OutdoorMembershipClub[]> => {
  try {
    const queryParts: string[] = [];
    if (params?.city && params.city.trim()) {
      queryParts.push(`city=${encodeURIComponent(params.city.trim())}`);
    } else {
      if (params?.latitude !== undefined && params?.latitude !== null && params?.latitude !== '') {
        queryParts.push(`latitude=${encodeURIComponent(params.latitude.toString())}`);
      }
      if (
        params?.longitude !== undefined &&
        params?.longitude !== null &&
        params?.longitude !== ''
      ) {
        queryParts.push(`longitude=${encodeURIComponent(params.longitude.toString())}`);
      }
    }
    if (params?.radius) queryParts.push(`radius=${encodeURIComponent(params.radius.toString())}`);
    if (params?.search && params.search.trim()) {
      queryParts.push(`search=${encodeURIComponent(params.search.trim())}`);
    }

    const queryString = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';
    const url = `${ENDPOINTS.OUTDOOR_MEMBERSHIP_PLANS}${queryString}`;
    // console.log('📡 Fetching outdoor membership plans from:', url);

    const response = await apiInstance.get(url);
    // console.log('✅ Outdoor membership plans fetched successfully from:', url);
    // console.log('📦 [clientApi] Raw response.data:', JSON.stringify(response.data, null, 2));
    const result = response.data;
    if (Array.isArray(result)) return result;
    if (Array.isArray(result?.data)) return result.data;
    return [];
  } catch (error: any) {
    if (error?.response?.status === 404 || error?.response?.status === 400) {
      console.log('ℹ️ No outdoor membership plans found (404/400), returning empty list');
      return [];
    }
    console.error(
      '❌ Error fetching outdoor membership plans:',
      error?.response?.data || error.message
    );
    return [];
  }
};

// ─── Membership Checkout & Buy ──────────────────────────────────────────────
export interface MembershipCheckoutBuyPayload {
  [key: string]: any;
}

export interface MembershipCheckoutBuyResponse {
  razorpayOrderId: string;
  keyId: string;
  amount: number;
  currency: string;
}

export const createMembershipCheckoutBuy = async (
  payload: MembershipCheckoutBuyPayload
): Promise<MembershipCheckoutBuyResponse> => {
  try {
    console.log(
      '💳 Initiating membership checkout buy with payload:',
      JSON.stringify(payload, null, 2)
    );
    const response = await apiInstance.post(ENDPOINTS.MEMBERSHIP_CHECKOUT_BUY, payload);
    console.log('✅ Checkout buy response:', JSON.stringify(response.data, null, 2));
    return response.data?.data || response.data;
  } catch (error: any) {
    console.error(
      '❌ Error creating membership checkout order:',
      error?.response?.data || error.message
    );
    throw error;
  }
};

// ─── Client Subscriptions API ───────────────────────────────────────────────
export interface ClientSubscriptionItem {
  membershipId: string;
  clubName: string;
  startDate: string;
  endDate: string;
  plan: string;
  membershipStatus: 'active' | 'expired' | 'paused' | 'cancelled' | string;
  clubCategory?: string;
  [key: string]: any;
}

export interface ClientSubscriptionsResponse {
  data: ClientSubscriptionItem[];
}

// Get client's purchased memberships / subscriptions: GET /api/client-details/me/subscriptions
export const getClientSubscriptions = async (): Promise<ClientSubscriptionsResponse> => {
  try {
    console.log('📡 [clientApi] Fetching client subscriptions from:', ENDPOINTS.CLIENT_SUBSCRIPTIONS);
    const response = await apiInstance.get(ENDPOINTS.CLIENT_SUBSCRIPTIONS);
    console.log('✅ [clientApi] Client subscriptions response:', JSON.stringify(response.data, null, 2));
    return response.data;
  } catch (error: any) {
    console.error(
      '❌ Error fetching client subscriptions:',
      error?.response?.data || error.message
    );
    throw error;
  }
};

// ─── Gym Free Trial API ─────────────────────────────────────────────────────
export interface BookGymTrialPayload {
  club_owner: string;
  trialDate: string; // "YYYY-MM-DD" e.g. "2026-11-17"
}

export interface GymTrialData {
  id: number;
  documentId: string;
  trialDate: string;
  trialstatus: string;
  createdAt: string;
  [key: string]: any;
}

export interface GymTrialQuota {
  trialsUsedInPeriod: number;
  trialsRemainingInPeriod: number;
  maxTrialsPerPeriod: number;
  periodWeeks: number;
  [key: string]: any;
}

export interface BookGymTrialResponse {
  message: string;
  data: GymTrialData;
  quota?: GymTrialQuota;
  [key: string]: any;
}

// Book a free trial for a club: POST /api/gym-trials
export const bookGymTrial = async (payload: BookGymTrialPayload): Promise<BookGymTrialResponse> => {
  try {
    console.log('🎟️ Booking gym trial with payload:', payload);
    const response = await apiInstance.post(ENDPOINTS.GYM_TRIALS, payload);
    console.log('✅ Gym trial booked successfully:', response.data);
    return response.data;
  } catch (error: any) {
    console.warn(
      'ℹ️ Gym trial booking response notice:',
      error?.response?.data?.message || error?.response?.data || error.message
    );
    throw error;
  }
};

export interface ClientTrialItem {
  id: number;
  documentId: string;
  clubName: string;
  clubAddress: string;
  latitude?: string | null;
  longitude?: string | null;
  trialDate: string;
  trialStatus: string;
  distance?: number | string | null;
  distanceUnit?: string | null;
  info?: string | null;
  checkintime?: string | null;
  closingTime?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

// Get client's booked gym trials: GET /api/client/my-trials
export const getClientGymTrials = async (): Promise<ClientTrialItem[] | null> => {
  try {
    const response = await apiInstance.get(ENDPOINTS.MY_TRIALS);
    return response.data;
  } catch (error: any) {
    try {
      const fb = await apiInstance.get(ENDPOINTS.GYM_TRIALS);
      return fb.data;
    } catch {
      return null;
    }
  }
};

export interface CancelGymTrialPayload {
  reason?: string;
}

export interface CancelGymTrialResponse {
  message: string;
  data: {
    id: number;
    documentId: string;
    trialDate: string;
    trialStatus: string;
    info?: string;
    cancellationReason?: string;
    [key: string]: any;
  };
  [key: string]: any;
}

export interface RescheduleGymTrialPayload {
  [key: string]: any;
}

export interface RescheduleGymTrialResponse {
  success?: boolean;
  message: string;
  data: {
    id: number;
    documentId: string;
    previousDate?: string;
    trialDate: string;
    trialStatus: string;
    info?: string;
    closingTime?: string;
    clubName?: string;
    clubAddress?: string;
    [key: string]: any;
  };
  [key: string]: any;
}

// Cancel a booked gym trial: POST /api/client/my-trials/:docid/cancel
export const cancelGymTrial = async (
  docId: string | number,
  payload?: CancelGymTrialPayload
): Promise<CancelGymTrialResponse> => {
  try {
    console.log(`🚫 Cancelling gym trial ${docId} with payload:`, payload);
    const response = await apiInstance.post(
      ENDPOINTS.CANCEL_TRIAL(docId),
      payload || { reason: 'Change of schedule' }
    );
    console.log('✅ Gym trial cancelled successfully:', response.data);
    return response.data;
  } catch (error: any) {
    console.error('❌ Error cancelling gym trial:', error?.response?.data || error.message);
    throw error;
  }
};

// Reschedule a gym trial: POST /api/client/my-trials/:docid/reschedule
export const rescheduleGymTrial = async (
  docId: string | number,
  payload?: RescheduleGymTrialPayload
): Promise<RescheduleGymTrialResponse> => {
  try {
    console.log(`🔄 Rescheduling gym trial ${docId} with payload:`, payload);
    const response = await apiInstance.post(ENDPOINTS.RESCHEDULE_TRIAL(docId), payload || {});
    console.log('✅ Gym trial rescheduled successfully:', response.data);
    return response.data;
  } catch (error: any) {
    console.error('❌ Error rescheduling gym trial:', error?.response?.data || error.message);
    throw error;
  }
};

// Offline Member / Existing Member Send OTP: POST /api/send-otp
export interface SendOfflineMemberOtpResponse {
  success: boolean;
  message: string;
  identifier: string;
  role: string;
  isOfflineMember?: boolean;
}

export const sendOfflineMemberOtp = async (
  identifier: string
): Promise<SendOfflineMemberOtpResponse> => {
  try {
    const clean = identifier.replace(/\D/g, '').slice(-10);
    const response = await apiInstance.post(ENDPOINTS.OFFLINE_MEMBER_SEND_OTP, {
      identifier: clean,
      role: 'client',
    });
    return response.data;
  } catch (error: any) {
    throw error;
  }
};

// Offline Member / Existing Member Verify OTP: POST /api/verify-otp
export interface VerifyOfflineMemberOtpResponse {
  jwt: string;
  user: any;
  pendingClaim?: {
    id: number;
    documentId: string;
    gymName: string;
    planName: string;
    startDate: string;
    endDate: string;
    claimStatus: string;
    claimUrl?: string;
  };
  message?: string;
}

export const verifyOfflineMemberOtp = async (
  identifier: string,
  otp: string
): Promise<VerifyOfflineMemberOtpResponse> => {
  try {
    const digits = identifier.replace(/\D/g, '');
    const formattedId =
      digits.startsWith('91') && digits.length === 12
        ? `+${digits}`
        : digits.length === 10
          ? `+91${digits}`
          : identifier.startsWith('+')
            ? identifier
            : `+91${digits.slice(-10)}`;

    const response = await apiInstance.post(ENDPOINTS.OFFLINE_MEMBER_VERIFY_OTP, {
      identifier: formattedId,
      otp: otp.trim(),
    });
    return response.data;
  } catch (error: any) {
    throw error;
  }
};

// Claim Member Pass: POST /api/client/claim-membership/:docId
export const claimMembershipApi = async (documentId: string | number) => {
  try {
    const response = await apiInstance.post(ENDPOINTS.CLAIM_MEMBERSHIP(documentId), {});
    return response.data;
  } catch (error: any) {
    throw error;
  }
};

// Pay at Gym: POST /api/client/pay-at-gym
export interface PayAtGymPayload {
  club_owner: string | number;
  membership_plan_price: string | number;
  [key: string]: any;
}

export interface PayAtGymData {
  id: number;
  documentId: string;
  gymName: string;
  gymAddress: string;
  planName: string;
  amountDue: number;
  paymentStatus: string;
  subscriptionStatus: string;
  requestedAt: string;
  [key: string]: any;
}

export interface PayAtGymResponse {
  success: boolean;
  message: string;
  data: PayAtGymData;
}

export const payAtGymApi = async (payload: PayAtGymPayload): Promise<PayAtGymResponse> => {
  try {
    const response = await apiInstance.post(ENDPOINTS.PAY_AT_GYM, payload);
    return response.data;
  } catch (error: any) {
    throw error;
  }
};

// Cancel Pay at Gym: POST /api/client/pay-at-gym/:docId/cancel
export const cancelPayAtGymApi = async (documentId: string | number) => {
  try {
    const response = await apiInstance.post(ENDPOINTS.CANCEL_PAY_AT_GYM(documentId), {});
    return response.data;
  } catch (error: any) {
    throw error;
  }
};

// Pending Approvals: GET /api/client/pending-approvals
export interface PendingApprovalItem {
  id?: number;
  documentId?: string;
  gymName?: string;
  gymAddress?: string;
  gymLocation?: [string, string] | string[];
  planName?: string;
  amountDue?: number;
  currency?: string;
  paymentStatus?: string;
  subscriptionStatus?: string;
  startDate?: string;
  endDate?: string;
  requestedAt?: string;
  timeAgo?: string;
  [key: string]: any;
}

export interface ClientPendingApprovalsResponse {
  hasPendingApproval: boolean;
  count?: number;
  pendingApprovals?: PendingApprovalItem | PendingApprovalItem[] | null;
  [key: string]: any;
}

export const getClientPendingApprovals = async (): Promise<ClientPendingApprovalsResponse> => {
  try {
    const response = await apiInstance.get(ENDPOINTS.CLIENT_PENDING_APPROVALS);
    return response.data;
  } catch (error: any) {
    throw error;
  }
};

// ─── Client Payout & Invoice Links API ─────────────────────────────────────
export interface ClientPayoutInvoice {
  id: string;
  type: 'gym_invoice' | 'fitfob_receipt' | string;
  number: string;
  status: 'ready' | 'pending' | 'processing' | 'failed' | string;
  downloadUrl: string;
}

export interface ClientMembershipPayoutResponse {
  membershipId: string;
  paymentStatus: 'paid' | 'pending' | 'failed' | 'refunded' | string;
  membershipStatus: 'active' | 'expired' | 'paused' | 'cancelled' | string;
  paidAt?: string | null;
  invoices: ClientPayoutInvoice[];
  notFound?: boolean;
  [key: string]: any;
}

export const resolvePayoutInvoiceUrl = (downloadUrl: string, invoiceId?: string): string => {
  const trimmed = (downloadUrl || '').trim();
  if (!trimmed && invoiceId) {
    return ENDPOINTS.CLIENT_PAYOUT_INVOICE_DOWNLOAD(invoiceId);
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const base = getApiBaseUrl().replace(/\/+$/, '');
  return `${base}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
};

// Get client purchase & invoice links for a membership:
// GET /api/client/payout/memberships/{{membershipId}}
export const getClientMembershipPayout = async (
  membershipId: string
): Promise<ClientMembershipPayoutResponse> => {
  if (!membershipId) {
    throw new Error('Membership ID is required');
  }
  try {
    const url = ENDPOINTS.CLIENT_PAYOUT_MEMBERSHIP(membershipId);
    console.log('📡 Fetching client payout membership from:', url);
    const response = await apiInstance.get(url);
    console.log('✅ Client payout membership response:', JSON.stringify(response.data, null, 2));
    const raw = response.data?.data || response.data;
    return {
      membershipId: raw?.membershipId || membershipId,
      paymentStatus: raw?.paymentStatus || 'pending',
      membershipStatus: raw?.membershipStatus || 'active',
      paidAt: raw?.paidAt || null,
      invoices: Array.isArray(raw?.invoices) ? raw.invoices : [],
      ...raw,
    };
  } catch (error: any) {
    if (error?.response?.status === 404) {
      console.warn(
        `⚠️ Payout record/route returned 404 for ${membershipId} at ${ENDPOINTS.CLIENT_PAYOUT_MEMBERSHIP(membershipId)}:`,
        error?.response?.data
      );
      return {
        membershipId,
        paymentStatus: 'unavailable',
        membershipStatus: 'unknown',
        paidAt: null,
        invoices: [],
        notFound: true,
      };
    }
    console.error(
      `❌ Error fetching client payout for membership ${membershipId}:`,
      error?.response?.data || error.message
    );
    throw error;
  }
};

export interface ClientInvoiceDownloadResult {
  resolvedUrl: string;
  contentType: string;
  bytes: Uint8Array;
  redirectUrl?: string;
  textContent?: string;
}

// Fetch an authenticated invoice binary/HTML document:
// GET {{baseUrl}}/api/client/payout/invoices/{{invoiceId}}/download
export const fetchClientInvoiceDocument = async (
  downloadUrl: string,
  invoiceId?: string
): Promise<ClientInvoiceDownloadResult> => {
  const resolvedUrl = resolvePayoutInvoiceUrl(downloadUrl, invoiceId);
  console.log('📡 [clientApi] Downloading invoice document from:', resolvedUrl, 'invoiceId:', invoiceId);
  try {
    const response = await apiInstance.get(resolvedUrl, {
      responseType: 'arraybuffer',
      headers: {
        Accept: 'application/pdf, text/html, application/json, */*',
      },
    });

    const rawContentType =
      response.headers?.['content-type'] ?? response.headers?.['Content-Type'] ?? '';
    const contentTypeHeader = String(rawContentType).toLowerCase();
    const bytes = new Uint8Array(response.data || []);
    console.log('✅ [clientApi] Invoice downloaded:', { resolvedUrl, contentTypeHeader, byteLength: bytes.length });

    const decodeUtf8 = (arr: Uint8Array) => {
      if (typeof TextDecoder !== 'undefined') {
        return new TextDecoder('utf-8').decode(arr);
      }
      let out = '';
      for (let i = 0; i < arr.length; i++) {
        out += String.fromCharCode(arr[i]);
      }
      return out;
    };

    if (contentTypeHeader.includes('application/json')) {
      const jsonStr = decodeUtf8(bytes);
      try {
        const parsed = JSON.parse(jsonStr);
        const directUrl = parsed?.downloadUrl || parsed?.url || parsed?.data?.url;
        return {
          resolvedUrl,
          contentType: contentTypeHeader,
          bytes,
          redirectUrl: directUrl ? resolvePayoutInvoiceUrl(directUrl) : undefined,
          textContent: jsonStr,
        };
      } catch {
        return { resolvedUrl, contentType: contentTypeHeader, bytes, textContent: jsonStr };
      }
    }

    if (contentTypeHeader.includes('text/html') || contentTypeHeader.includes('text/plain')) {
      return {
        resolvedUrl,
        contentType: contentTypeHeader,
        bytes,
        textContent: decodeUtf8(bytes),
      };
    }

    return {
      resolvedUrl,
      contentType: contentTypeHeader || 'application/pdf',
      bytes,
    };
  } catch (error: any) {
    console.error('❌ Error downloading client invoice:', error?.response?.data || error.message);
    throw error;
  }
};
