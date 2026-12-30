import { MessageSquare, PackageX, RotateCcw, Truck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { useSellerDashboard } from '@/features/orders/api/orders';
import { SellerDashboard } from '@/types/api';
import { cn } from '@/utils/cn';
import { formatPrice } from '@/utils/format';

const PERIODS = [7, 30, 90];

// The reason the date is read as UTC is because the server already chose the day, and the browser must not move it to another one.
const dayLabel = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

const ToDo = ({ toDo }: { toDo: SellerDashboard['to_do'] }) => (
  <section aria-labelledby="to-do">
    <h2 id="to-do" className="text-lg font-semibold">
      To do
    </h2>
    <ul className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[
        {
          name: 'Orders to ship',
          icon: Truck,
          count: toDo.to_ship,
          to: paths.app.sellerOrders.getHref('paid'),
        },
        {
          name: 'Returns to answer',
          icon: RotateCcw,
          count: toDo.returns,
          to: paths.app.sellerOrders.getHref('return_requested'),
        },
        {
          name: 'Reviews without a reply',
          icon: MessageSquare,
          count: toDo.unanswered_reviews,
          to: paths.app.sellerReviews.getHref(),
        },
        {
          name: 'Products without stock',
          icon: PackageX,
          count: toDo.sold_out,
          to: paths.app.sellerProducts.getHref(),
        },
      ].map((item) => (
        <li key={item.name}>
          <Link
            to={item.to}
            className={cn(
              'flex h-full items-start gap-3 rounded-lg border bg-card p-4 transition-shadow hover:shadow-md',
              item.count > 0 && 'border-amber-300 bg-amber-50',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-full',
                item.count > 0
                  ? 'bg-amber-200 text-amber-900'
                  : 'bg-muted text-muted-foreground',
              )}
            >
              <item.icon className="size-5" />
            </span>
            <span className="min-w-0">
              <span
                className={cn(
                  'block font-display text-2xl font-bold tabular-nums',
                  item.count === 0 && 'text-muted-foreground',
                )}
              >
                {item.count}
              </span>
              <span
                className={cn(
                  'text-sm',
                  item.count > 0 ? 'font-medium' : 'text-muted-foreground',
                )}
              >
                {item.name}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  </section>
);

type FigureProps = {
  name: string;
  now: number;
  before: number;
  days: number;
  format?: (value: number) => string;
};

const Figure = ({ name, now, before, days, format = String }: FigureProps) => {
  const percent = before ? Math.round(((now - before) / before) * 100) : null;
  return (
    <div className="rounded border bg-card p-4">
      <dt className="text-sm text-muted-foreground">{name}</dt>
      <dd className="break-words font-display text-2xl font-semibold tabular-nums">
        {format(now)}
      </dd>
      <dd className="text-xs text-muted-foreground">
        {percent === null
          ? `None in the ${days} days before`
          : `${percent > 0 ? '+' : ''}${percent}% against the ${days} days before`}
      </dd>
    </div>
  );
};

const Chart = ({ daily }: { daily: SellerDashboard['daily'] }) => {
  const max = Math.max(...daily.map((day) => day.sales));
  const best = daily.find((day) => day.sales === max);
  return (
    <figure className="rounded border bg-card p-4">
      <figcaption className="text-sm font-medium">Sales per day</figcaption>
      {max > 0 && best ? (
        <>
          <p className="text-xs text-muted-foreground">
            Best day: {dayLabel(best.date)}, {formatPrice(best.sales)}
          </p>
          <div
            aria-hidden="true"
            className={`mt-4 flex h-40 items-end border-b ${daily.length > 30 ? 'gap-px' : 'gap-1'}`}
          >
            {daily.map((day) => (
              <div
                key={day.date}
                title={`${dayLabel(day.date)}: ${formatPrice(day.sales)}`}
                className="flex h-full flex-1 items-end hover:bg-muted"
              >
                <div
                  className="w-full rounded-t-sm bg-primary"
                  style={{
                    height: `${(day.sales / max) * 100}%`,
                    minHeight: day.sales ? 2 : 0,
                  }}
                />
              </div>
            ))}
          </div>
          <div
            aria-hidden="true"
            className="mt-1 flex justify-between text-xs text-muted-foreground"
          >
            <span>{dayLabel(daily[0].date)}</span>
            <span>{dayLabel(daily[daily.length - 1].date)}</span>
          </div>
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer py-3 text-primary">
              Show the numbers
            </summary>
            <table className="w-full text-left">
              <thead>
                <tr className="text-muted-foreground">
                  <th className="py-1 font-medium">Day</th>
                  <th className="py-1 text-right font-medium">Orders</th>
                  <th className="py-1 text-right font-medium">Sales</th>
                </tr>
              </thead>
              <tbody>
                {daily
                  .filter((day) => day.orders > 0)
                  .reverse()
                  .map((day) => (
                    <tr key={day.date} className="border-t tabular-nums">
                      <td className="py-1">{dayLabel(day.date)}</td>
                      <td className="py-1 text-right">{day.orders}</td>
                      <td className="py-1 text-right">
                        {formatPrice(day.sales)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </details>
        </>
      ) : (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No sales in this period.
        </p>
      )}
    </figure>
  );
};

const BestProducts = ({
  products,
}: {
  products: SellerDashboard['best_products'];
}) => (
  <section aria-labelledby="best" className="rounded border bg-card p-4">
    <h3 id="best" className="text-sm font-medium">
      Best products
    </h3>
    {products.length === 0 ? (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No products sold in this period.
      </p>
    ) : (
      <>
        <p className="text-xs text-muted-foreground">
          Prices before vouchers of your shop
        </p>
        <ol className="mt-2 divide-y">
          {products.map((product) => (
            <li key={product.product_id}>
              <Link
                to={paths.product.getHref(product.product_id)}
                className="flex min-h-11 items-center gap-3 py-2 text-sm hover:underline"
              >
                {product.image_url ? (
                  <img
                    src={product.image_url}
                    alt=""
                    loading="lazy"
                    className="size-10 shrink-0 rounded object-cover"
                  />
                ) : (
                  <span className="size-10 shrink-0 rounded bg-muted" />
                )}
                <span className="min-w-0 flex-1 break-words">
                  {product.product_name}
                </span>
                <span className="shrink-0 text-right tabular-nums">
                  {product.units} sold
                  <span className="block text-muted-foreground">
                    {formatPrice(product.sales)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </>
    )}
  </section>
);

const SellerDashboardRoute = () => {
  const [days, setDays] = useState(PERIODS[0]);
  const query = useSellerDashboard(days);
  const { data } = query;

  return (
    <ContentLayout title="Seller dashboard">
      <Head title="Seller dashboard" />
      <QueryState
        isLoading={query.isLoading && !data}
        isError={query.isError && !data}
        onRetry={() => query.refetch()}
        loadingLabel="Loading the dashboard"
        errorMessage="Could not load the dashboard."
      />
      {data && (
        <div
          className={`space-y-6 ${query.isPlaceholderData ? 'opacity-60' : ''}`}
          aria-busy={query.isPlaceholderData}
        >
          <ToDo toDo={data.to_do} />
          <section aria-labelledby="sales" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="sales" className="text-lg font-semibold">
                Sales
              </h2>
              <div role="group" aria-label="Period" className="flex gap-2">
                {PERIODS.map((period) => (
                  <button
                    key={period}
                    type="button"
                    aria-pressed={days === period}
                    onClick={() => setDays(period)}
                    className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm ${
                      days === period
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'bg-card'
                    }`}
                  >
                    {period} days
                  </button>
                ))}
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 [&>*:first-child]:col-span-2 sm:[&>*:first-child]:col-span-1">
              <Figure
                name="Sales"
                now={data.current.sales}
                before={data.previous.sales}
                days={data.days}
                format={formatPrice}
              />
              <Figure
                name="Orders"
                now={data.current.orders}
                before={data.previous.orders}
                days={data.days}
              />
              <Figure
                name="Items sold"
                now={data.current.units}
                before={data.previous.units}
                days={data.days}
              />
            </dl>
            <div className="grid items-start gap-3 lg:grid-cols-2">
              <Chart daily={data.daily} />
              <BestProducts products={data.best_products} />
            </div>
            <p className="text-xs text-muted-foreground">
              Paid orders that were not cancelled or refunded, on the day of
              payment (WIB). Without shipping, and minus the vouchers of your
              shop.
            </p>
          </section>
        </div>
      )}
    </ContentLayout>
  );
};

export default SellerDashboardRoute;
