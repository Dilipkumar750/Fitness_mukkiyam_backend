import mongoose from 'mongoose';

const createFlexibleSchema = (collectionName) =>
  new mongoose.Schema(
    {
      id: { type: String, required: true, unique: true, index: true },
    },
    {
      strict: false,
      timestamps: true,
      collection: collectionName,
      versionKey: false,
    }
  );

export const MongoModels = {
  programs: mongoose.models.Program || mongoose.model('Program', createFlexibleSchema('programs')),
  pricing:
    mongoose.models.PricingPlan || mongoose.model('PricingPlan', createFlexibleSchema('pricing')),
  trainingPlans:
    mongoose.models.TrainingPlan ||
    mongoose.model('TrainingPlan', createFlexibleSchema('training_plans')),
  reviews: mongoose.models.Review || mongoose.model('Review', createFlexibleSchema('reviews')),
  blogs: mongoose.models.Blog || mongoose.model('Blog', createFlexibleSchema('blogs')),
  inquiries:
    mongoose.models.Inquiry || mongoose.model('Inquiry', createFlexibleSchema('inquiries')),
  members: mongoose.models.Member || mongoose.model('Member', createFlexibleSchema('members')),
  workoutPlans:
    mongoose.models.WorkoutPlan ||
    mongoose.model('WorkoutPlan', createFlexibleSchema('workout_plans')),
  dietPlans:
    mongoose.models.DietPlan || mongoose.model('DietPlan', createFlexibleSchema('diet_plans')),
  payments: mongoose.models.Payment || mongoose.model('Payment', createFlexibleSchema('payments')),
  progressLogs:
    mongoose.models.ProgressLog ||
    mongoose.model('ProgressLog', createFlexibleSchema('progress_logs')),
  workoutLogs:
    mongoose.models.WorkoutLog ||
    mongoose.model('WorkoutLog', createFlexibleSchema('workout_logs')),
  users: mongoose.models.StaffUser || mongoose.model('StaffUser', createFlexibleSchema('users')),
  batches: mongoose.models.LiveBatch || mongoose.model('LiveBatch', createFlexibleSchema('batches')),
};
