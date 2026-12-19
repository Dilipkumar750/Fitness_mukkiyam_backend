import { createCollectionModel } from './BaseModel.js';

export const ProgramModel = createCollectionModel('programs', 'prog');
export const PricingModel = createCollectionModel('pricing', 'plan');
export const TrainingPlanModel = createCollectionModel('trainingPlans', 'tp');
export const ReviewModel = createCollectionModel('reviews', 'rev');
export const BlogModel = createCollectionModel('blogs', 'blog');
export const InquiryModel = createCollectionModel('inquiries', 'inq');

export const MemberModel = createCollectionModel('members', 'mem');
export const WorkoutPlanModel = createCollectionModel('workoutPlans', 'wp');
export const DietPlanModel = createCollectionModel('dietPlans', 'dp');
export const PaymentModel = createCollectionModel('payments', 'pay');
export const ProgressLogModel = createCollectionModel('progressLogs', 'plog');
export const WorkoutLogModel = createCollectionModel('workoutLogs', 'wlog');
export const UserModel = createCollectionModel('users', 'usr');
export const BatchModel = createCollectionModel('batches', 'batch');
