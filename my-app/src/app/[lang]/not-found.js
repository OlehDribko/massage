import NotFoundView from '@/components/layout/NotFoundView';

// notFound() in a page (unknown /reserver/[serviceId], dev pages): the 404
// of that language inside the site layout. URLs without any page get the
// same view from app/global-not-found.js.
export default function NotFound() {
  return <NotFoundView />;
}
