import {
  ProgramModel,
  PricingModel,
  TrainingPlanModel,
  ReviewModel,
  BlogModel,
  InquiryModel,
  MemberModel,
  WorkoutPlanModel,
  DietPlanModel,
  PaymentModel,
  UserModel,
  BatchModel,
} from '../models/index.js';

export async function getDashboardStats(req, res) {
  const [
    programs,
    pricing,
    trainingPlans,
    reviews,
    blogs,
    inquiries,
    members,
    workoutPlans,
    dietPlans,
    payments,
    users,
    batches,
  ] = await Promise.all([
    ProgramModel.findAll(),
    PricingModel.findAll(),
    TrainingPlanModel.findAll(),
    ReviewModel.findAll(),
    BlogModel.findAll(),
    InquiryModel.findAll(),
    MemberModel.findAll(),
    WorkoutPlanModel.findAll(),
    DietPlanModel.findAll(),
    PaymentModel.findAll(),
    UserModel.findAll(),
    BatchModel.findAll(),
  ]);

  const publishedReviews = reviews.filter((r) => r.status !== 'hidden');
  const averageRating = publishedReviews.length
    ? Number(
        (
          publishedReviews.reduce((sum, r) => sum + (Number(r.rating) || 5), 0) /
          publishedReviews.length
        ).toFixed(2)
      )
    : 5;

  const publishedBlogs = blogs.filter((b) => b.status !== 'draft');
  const newInquiries = inquiries.filter((i) => i.status === 'new').length;
  const activeMembers = members.filter((m) => m.membership?.status === 'active').length;
  const paidPayments = payments.filter((p) => p.status === 'paid');
  const totalRevenue = paidPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const programCategories = programs.reduce((acc, p) => {
    const key = p.category || 'other';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const pricingCategories = pricing.reduce((acc, p) => {
    const key = p.category || 'workout';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  return res.json({
    success: true,
    data: {
      counts: {
        programs: programs.length,
        activePrograms: programs.filter((p) => p.isActive !== false).length,
        pricing: pricing.length,
        trainingPlans: trainingPlans.length,
        reviews: reviews.length,
        publishedReviews: publishedReviews.length,
        averageRating,
        blogs: blogs.length,
        publishedBlogs: publishedBlogs.length,
        inquiries: inquiries.length,
        newInquiries,
        members: members.length,
        activeMembers,
        workoutPlans: workoutPlans.length,
        dietPlans: dietPlans.length,
        payments: payments.length,
        paidPayments: paidPayments.length,
        totalRevenue,
        users: users.length,
        enabledUsers: users.filter((u) => u.isEnabled !== false).length,
        batches: batches.length,
      },
      breakdowns: {
        programCategories,
        pricingCategories,
      },
      recentReviews: reviews.slice(0, 5),
      recentBlogs: blogs.slice(0, 4).map(({ id, slug, title, category, author, date, status }) => ({
        id,
        slug,
        title,
        category,
        author,
        date,
        status: status || 'published',
      })),
      recentInquiries: inquiries.slice(0, 5),
    },
  });
}
