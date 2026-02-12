import '../styles/globals.css';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import ClientOnly from '../components/ClientOnly';
import ErrorBoundary from '../components/ErrorBoundary';
import { isAuthenticated, isAdmin, isStaff, isTenant } from '../lib/auth';

function MyApp({ Component, pageProps }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check authentication on client side only
    const publicPaths = ['/login'];
    const isPublicPath = publicPaths.includes(router.pathname);

    if (!isPublicPath && !isAuthenticated()) {
      router.push('/login');
      return;
    }

    // Role-based path restrictions
    const adminOnlyPaths = ['/users'];
    const managementPaths = ['/categories', '/inventory', '/sales', '/prediction'];

    const isManagementPath = managementPaths.some(path => router.pathname.startsWith(path));
    const isAdminOnlyPath = adminOnlyPaths.some(path => router.pathname.startsWith(path));

    const canManage = isAdmin() || isStaff() || isTenant();

    if (isAdminOnlyPath && !isAdmin()) {
      router.push('/products');
    } else if (isManagementPath && !canManage) {
      router.push('/products');
    } else {
      setLoading(false);
    }
  }, [router.pathname]);

  // Show loading or nothing while checking auth
  if (loading && router.pathname !== '/login') {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>Loading...</div>;
  }

  // Don't wrap login page with Layout
  if (router.pathname === '/login') {
    return (
      <ErrorBoundary>
        <ClientOnly>
          <Component {...pageProps} />
        </ClientOnly>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <ClientOnly>
        <Layout>
          <Component {...pageProps} />
        </Layout>
      </ClientOnly>
    </ErrorBoundary>
  );
}

export default MyApp;
