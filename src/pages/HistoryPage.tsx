import {
  PredictionHistory,
  type SavedPredictionRecord,
} from '../components/PredictionHistory';

interface HistoryPageProps {
  items: SavedPredictionRecord[];
  storageMode?: 'mongodb' | 'memory' | null;
  loading: boolean;
  error: string | null;
  errorCode: string | null;
  successMessage: string | null;
  deletingId: string | null;
  selectedItem: SavedPredictionRecord | null;
  loadingDetailId: string | null;
  onRefresh: () => void;
  onViewDetail: (predictionId: string) => void;
  onCloseDetail: () => void;
  onDelete: (predictionId: string) => void;
  onDismissSuccess: () => void;
  onExplain?: (predictionId: string) => void;
}

export function HistoryPage(props: HistoryPageProps) {
  return (
    <div className="[&>#prediction-history]:mt-0 [&>#prediction-history]:border-t-0 [&>#prediction-history]:pt-0">
      <PredictionHistory {...props} />
    </div>
  );
}
