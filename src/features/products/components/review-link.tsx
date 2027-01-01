import { Link } from 'react-router';

import { paths } from '@/config/paths';

import { useMyReview } from '../api/reviews';

// The reason this asks for the review is because a buyer can review a product only once, also after a second order.
export const ReviewLink = ({ productId }: { productId: number }) => {
  const mine = useMyReview(productId, true).data;
  return (
    <Link
      to={`${paths.product.getHref(productId)}#reviews`}
      className="flex min-h-11 items-center text-primary underline underline-offset-4 hover:no-underline"
    >
      {mine?.review ? 'See your review' : 'Write a review'}
    </Link>
  );
};
