import { OrderList } from '@/app/routes/app/seller/orders';

// The reason the page opens on disputes is because those are the orders that wait for an admin.
const AdminOrdersRoute = () => (
  <OrderList
    title="All orders"
    empty="No orders in this status"
    params={{ scope: 'all' }}
    initialStatus="return_disputed"
  />
);

export default AdminOrdersRoute;
