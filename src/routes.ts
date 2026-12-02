export type PageId =
  | 'dashboard'
  | 'predict'
  | 'evaluation'
  | 'history'
  | 'dataset'
  | 'explainability'
  | 'about';

export interface AppRoute {
  id: PageId;
  path: string;
  label: string;
  title: string;
  description: string;
}

export const APP_ROUTES: AppRoute[] = [
  {
    id: 'dashboard',
    path: '/',
    label: 'Dashboard',
    title: 'CardioPredict Dashboard',
    description:
      'Overview of the Artificial Neural Network cardiovascular classification prototype, held-out evaluation metrics, and module navigation.',
  },
  {
    id: 'predict',
    path: '/predict',
    label: 'Predict',
    title: 'Cardiovascular Disease Prediction',
    description:
      'Enter the 11 clinical and lifestyle parameters to generate an ANN dataset-class prediction and optionally save it to MongoDB History.',
  },
  {
    id: 'evaluation',
    path: '/evaluation',
    label: 'Model Evaluation',
    title: 'Model Evaluation Metrics & Curves',
    description:
      'Held-out test set performance metrics, confusion matrix, ROC curve, and Precision-Recall curve from the trained ANN model.',
  },
  {
    id: 'history',
    path: '/history',
    label: 'Prediction History',
    title: 'Saved Prediction History',
    description:
      'View, inspect, and delete prediction records explicitly saved to MongoDB Atlas.',
  },
  {
    id: 'dataset',
    path: '/dataset',
    label: 'Dataset Explorer',
    title: 'Dataset Explorer',
    description:
      'Inspection of the cleaned Kaggle Cardiovascular Disease dataset used for training and held-out evaluation.',
  },
  {
    id: 'explainability',
    path: '/explainability',
    label: 'Explainable AI',
    title: 'Explainable AI (Feature Importance)',
    description:
      'Global model interpretability on the held-out test dataset for the trained CardioPredict ANN.',
  },
  {
    id: 'about',
    path: '/about',
    label: 'About Project',
    title: 'About CardioPredict',
    description:
      'Academic project scope, system architecture, dataset details, and model methodology.',
  },
];

export function normalizePath(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  return pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

export function getRouteByPath(pathname: string): AppRoute {
  const normalized = normalizePath(pathname);
  return APP_ROUTES.find((r) => r.path === normalized) ?? APP_ROUTES[0];
}
