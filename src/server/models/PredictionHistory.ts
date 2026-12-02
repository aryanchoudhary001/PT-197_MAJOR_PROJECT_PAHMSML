import mongoose, { Schema, type HydratedDocument } from 'mongoose';

export interface PredictionHistoryInputFeatures {
  age: number;
  gender: 1 | 2;
  height: number;
  weight: number;
  ap_hi: number;
  ap_lo: number;
  cholesterol: 1 | 2 | 3;
  gluc: 1 | 2 | 3;
  smoke: 0 | 1;
  alco: 0 | 1;
  active: 0 | 1;
}

export interface PredictionHistoryClassProbabilities {
  class0: number;
  class1: number;
  predicted: number;
}

export interface PredictionHistoryModelInfo {
  modelType: string;
  threshold: number;
  dataset: string;
  targetColumn: string;
  recordsAfterCleaning?: number;
}

export interface PredictionHistoryAttrs {
  predictionId: string;
  personName?: string;
  inputFeatures: PredictionHistoryInputFeatures;
  predictedClass: 0 | 1;
  classProbabilities: PredictionHistoryClassProbabilities;
  predictionTimestamp: Date;
  modelInfo: PredictionHistoryModelInfo;
}

export interface PredictionHistoryDTO {
  predictionId: string;
  personName?: string;
  inputFeatures: PredictionHistoryInputFeatures;
  predictedClass: 0 | 1;
  classProbabilities: PredictionHistoryClassProbabilities;
  predictionTimestamp: string;
  modelInfo: PredictionHistoryModelInfo;
  savedAt: string;
}

const inputFeaturesSchema = new Schema<PredictionHistoryInputFeatures>(
  {
    age: { type: Number, required: true, min: 18, max: 100 },
    gender: { type: Number, required: true, enum: [1, 2] },
    height: { type: Number, required: true, min: 100, max: 230 },
    weight: { type: Number, required: true, min: 30, max: 250 },
    ap_hi: { type: Number, required: true, min: 70, max: 250 },
    ap_lo: { type: Number, required: true, min: 40, max: 150 },
    cholesterol: { type: Number, required: true, enum: [1, 2, 3] },
    gluc: { type: Number, required: true, enum: [1, 2, 3] },
    smoke: { type: Number, required: true, enum: [0, 1] },
    alco: { type: Number, required: true, enum: [0, 1] },
    active: { type: Number, required: true, enum: [0, 1] },
  },
  { _id: false }
);

const classProbabilitiesSchema = new Schema<PredictionHistoryClassProbabilities>(
  {
    class0: { type: Number, required: true, min: 0, max: 1 },
    class1: { type: Number, required: true, min: 0, max: 1 },
    predicted: { type: Number, required: true, min: 0, max: 1 },
  },
  { _id: false }
);

const modelInfoSchema = new Schema<PredictionHistoryModelInfo>(
  {
    modelType: { type: String, required: true },
    threshold: { type: Number, required: true },
    dataset: { type: String, required: true },
    targetColumn: { type: String, required: true },
    recordsAfterCleaning: { type: Number, required: false },
  },
  { _id: false }
);

const predictionHistorySchema = new Schema<PredictionHistoryAttrs>(
  {
    predictionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    // Optional metadata label entered by the user; kept separate from the 11 ANN features.
    personName: {
      type: String,
      required: false,
      trim: true,
      maxlength: 80,
      index: true,
    },
    inputFeatures: {
      type: inputFeaturesSchema,
      required: true,
    },
    predictedClass: {
      type: Number,
      required: true,
      enum: [0, 1],
    },
    classProbabilities: {
      type: classProbabilitiesSchema,
      required: true,
    },
    predictionTimestamp: {
      type: Date,
      required: true,
      index: -1,
    },
    modelInfo: {
      type: modelInfoSchema,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'prediction_histories',
  }
);

export type PredictionHistoryDocument = HydratedDocument<PredictionHistoryAttrs> & {
  createdAt?: Date;
  updatedAt?: Date;
};

export const PredictionHistoryModel =
  (mongoose.models.PredictionHistory as mongoose.Model<PredictionHistoryAttrs> | undefined) ??
  mongoose.model<PredictionHistoryAttrs>('PredictionHistory', predictionHistorySchema);

// Converts a Mongoose record (including older records without personName) into a clean API DTO.
export function toPredictionHistoryDTO(
  doc: PredictionHistoryAttrs & { createdAt?: Date }
): PredictionHistoryDTO {
  const trimmedPersonName =
    typeof doc.personName === 'string' ? doc.personName.trim().slice(0, 80) : '';

  return {
    predictionId: doc.predictionId,
    ...(trimmedPersonName ? { personName: trimmedPersonName } : {}),
    inputFeatures: doc.inputFeatures,
    predictedClass: doc.predictedClass,
    classProbabilities: doc.classProbabilities,
    predictionTimestamp: new Date(doc.predictionTimestamp).toISOString(),
    modelInfo: doc.modelInfo,
    savedAt: doc.createdAt
      ? new Date(doc.createdAt).toISOString()
      : new Date(doc.predictionTimestamp).toISOString(),
  };
}
