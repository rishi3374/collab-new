import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    name: String,
    description: String,
    language: String,
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    inviteCode: { type: String, index: true, unique: true, sparse: true },
  },
  { timestamps: true }
);

export default mongoose.model('Project', projectSchema);


