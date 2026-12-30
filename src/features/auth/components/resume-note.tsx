import { RESUME_PARAM } from '@/utils/pending-cart';

export const ResumeNote = ({ redirectTo }: { redirectTo: string }) =>
  redirectTo.includes(`${RESUME_PARAM}=1`) ? (
    <p className="mb-5 rounded-md bg-muted p-3 text-sm">
      Log in or register to buy this product. We keep your choice.
    </p>
  ) : null;
