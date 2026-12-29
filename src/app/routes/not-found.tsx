import { Head } from '@/components/seo';
import { Link } from '@/components/ui/link';
import { paths } from '@/config/paths';

const NotFoundRoute = () => {
  return (
    <main
      id="main-content"
      className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center"
    >
      <Head title="Page not found" />
      <h1 className="text-2xl font-bold">404 - Not Found</h1>
      <p className="text-muted-foreground">
        Sorry, the page you are looking for does not exist.
      </p>
      <Link
        to={paths.home.getHref()}
        replace
        className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4 hover:no-underline"
      >
        Go to Home
      </Link>
    </main>
  );
};

export default NotFoundRoute;
