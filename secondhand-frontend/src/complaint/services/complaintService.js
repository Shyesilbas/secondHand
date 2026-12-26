import { get, post } from '../../common/services/api/request.js';
import { API_ENDPOINTS } from '../../common/constants/apiEndpoints.js';
import { uploadImage } from '../../common/services/imageUploadService.js';
import { ComplaintDto, createComplaintRequest, isValidComplaintDto } from '../types/complaintTypes.js';

const toDto = (response) => {
  const dto = new ComplaintDto(response);
  if (!isValidComplaintDto(dto)) throw new Error('Invalid complaint response');
  return dto;
};

const toList = (response) => (Array.isArray(response) ? response.map((item) => new ComplaintDto(item)) : []);

export const createComplaint = async (data) =>
  toDto(await post(API_ENDPOINTS.COMPLAINTS.CREATE, createComplaintRequest(data)));

export const getMyComplaints = async () => toList(await get(API_ENDPOINTS.COMPLAINTS.MY_COMPLAINTS));

export const getReceivedComplaints = async () => toList(await get(API_ENDPOINTS.COMPLAINTS.RECEIVED));

export const submitAppeal = async ({ complaintId, reason }) =>
  toDto(await post(API_ENDPOINTS.COMPLAINTS.APPEAL(complaintId), { reason: reason.trim() }));

export const getMyRestriction = () => get(API_ENDPOINTS.COMPLAINTS.MY_RESTRICTION);

/** Every sanction the signed-in user has had, newest first. */
export const getMySanctions = () => get(API_ENDPOINTS.COMPLAINTS.MY_SANCTIONS);

/** Evidence keeps more detail than a listing photo, because screenshots have to stay readable. */
export const uploadEvidenceImage = (file) => uploadImage(file, { maxSide: 1600, quality: 0.85 });
