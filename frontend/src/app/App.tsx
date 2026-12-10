import { InvestorRouteState } from '../features/expansion/InvestorRouteState';
import { AdminRouteState } from '../features/admin/AdminRouteState';
import { RegistrationPage } from '../features/auth/RegistrationPage';
import { Notice } from '../shared/components/Notice';
import { lazy, Suspense } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { AuthPage } from '../features/auth/AuthPage';
import { RegistrationChoice } from '../features/auth/AuthSurface';
import { InvestorRegistrationPage } from '../features/auth/InvestorRegistrationPage';
import { AccountArea } from '../features/business/AccountArea';
import { Catalog, BusinessDetail } from '../features/discovery/DiscoveryPages';
import { Directory } from '../features/discovery/DirectoryPage';
import { PublicOpportunities } from '../features/partnerships/TradeWorkspace';
import { Layout } from './layouts/SiteLayout';
import { Landing } from '../features/marketing/LandingPage';
import {
  ConsignmentGuide,
  AboutLokama,
  InfoPage,
  PublicSupportPage,
  info,
} from '../features/marketing/InformationPages';

const ExpansionPublic = lazy(() =>
  import('../features/expansion/ExpansionWorkspace').then((m) => ({ default: m.ExpansionPublic })),
);
const ExpansionDetail = lazy(() =>
  import('../features/expansion/ExpansionWorkspace').then((m) => ({ default: m.ExpansionDetail })),
);
const CapitalArea = lazy(() =>
  import('../features/expansion/ExpansionWorkspace').then((m) => ({ default: m.CapitalArea })),
);
const DiscussionPage = lazy(() =>
  import('../features/expansion/ExpansionWorkspace').then((m) => ({ default: m.DiscussionPage })),
);
const AdminArea = lazy(() =>
  import('../features/platform/PlatformPages').then((m) => ({ default: m.AdminArea })),
);
const MapPage = lazy(() => import('../features/map/MapPage'));

export function App() {
  return (
    <Suspense
      fallback={
        <div className="container section">
          <Notice>Memuat Lokama…</Notice>
        </div>
      }
    >
      <Routes>
        <Route element={<Layout />}>
          <Route
            index
            element={<Landing />}
          />
          <Route
            path="umkm"
            element={<Directory />}
          />
          <Route
            path="umkm/:slug"
            element={<BusinessDetail />}
          />
          <Route
            path="produk"
            element={<Catalog />}
          />
          <Route
            path="peta"
            element={
              <Suspense
                fallback={
                  <div className="container section">
                    <Notice>Memuat halaman peta…</Notice>
                  </div>
                }
              >
                <MapPage />
              </Suspense>
            }
          />
          <Route
            path="cara-kerja"
            element={<ConsignmentGuide />}
          />
          <Route
            path="tentang"
            element={<AboutLokama />}
          />
          {Object.keys(info)
            .filter((name) => name !== 'bantuan')
            .map((name) => (
              <Route
                key={name}
                path={name}
                element={<InfoPage name={name as keyof typeof info} />}
              />
            ))}
          <Route
            path="bantuan"
            element={<PublicSupportPage />}
          />
          <Route
            path="masuk"
            element={
              <AuthPage
                key="login"
                mode="login"
              />
            }
          />
          <Route
            path="daftar"
            element={<RegistrationChoice />}
          />
          <Route
            path="daftar/umkm"
            element={<RegistrationPage />}
          />
          <Route
            path="daftar/investor"
            element={<InvestorRegistrationPage />}
          />
          <Route
            path="lupa-kata-sandi"
            element={
              <AuthPage
                key="recovery"
                mode="recovery"
              />
            }
          />
          <Route
            path="atur-kata-sandi"
            element={
              <AuthPage
                key="password"
                mode="password"
              />
            }
          />
          <Route
            path="onboarding"
            element={<AccountArea section="onboarding" />}
          />
          <Route
            path="app"
            element={<AccountArea section="home" />}
          />
          <Route
            path="app/produk"
            element={<AccountArea section="products" />}
          />
          <Route
            path="app/pengaturan"
            element={<AccountArea section="settings" />}
          />
          <Route
            path="kemitraan/peluang"
            element={<PublicOpportunities />}
          />
          <Route
            path="app/peluang"
            element={<AccountArea section="opportunities" />}
          />
          <Route
            path="app/kemitraan"
            element={<AccountArea section="partnerships" />}
          />
          <Route
            path="app/stok"
            element={<AccountArea section="stock" />}
          />
          <Route
            path="app/kasir"
            element={<AccountArea section="cashier" />}
          />
          <Route
            path="app/laporan"
            element={<AccountArea section="reports" />}
          />
          <Route
            path="app/stok/kedaluwarsa"
            element={<AccountArea section="expiry" />}
          />
          <Route
            path="app/kemitraan/kondisi"
            element={<AccountArea section="health" />}
          />
          <Route
            path="app/kemitraan/rekomendasi"
            element={<AccountArea section="recommendations" />}
          />
          <Route
            path="app/pasokan"
            element={<AccountArea section="supply" />}
          />
          <Route
            path="app/ai"
            element={<AccountArea section="assistant" />}
          />
          <Route
            path="app/ekspansi"
            element={<AccountArea section="expansion" />}
          />
          <Route
            path="app/chat"
            element={<AccountArea section="chat" />}
          />
          <Route
            path="app/notifikasi"
            element={<AccountArea section="notifications" />}
          />
          <Route
            path="app/bantuan"
            element={<AccountArea section="support" />}
          />
          <Route
            path="ekspansi"
            element={<ExpansionPublic />}
          />
          <Route
            path="ekspansi/:id"
            element={<ExpansionDetail />}
          />
          <Route
            path="mitra-modal"
            element={
              <Suspense fallback={<InvestorRouteState />}>
                <CapitalArea />
              </Suspense>
            }
          />
          <Route
            path="mitra-modal/:section"
            element={
              <Suspense fallback={<InvestorRouteState />}>
                <CapitalArea />
              </Suspense>
            }
          />
          <Route
            path="mitra-modal/diskusi/:id"
            element={
              <Suspense fallback={<InvestorRouteState />}>
                <CapitalArea />
              </Suspense>
            }
          />
          <Route
            path="diskusi/:id"
            element={<DiscussionPage />}
          />
          <Route
            path="app/diskusi/:id"
            element={<DiscussionPage />}
          />
          <Route
            path="admin"
            element={
              <Suspense fallback={<AdminRouteState />}>
                <AdminArea />
              </Suspense>
            }
          />
          <Route
            path="admin/:section"
            element={
              <Suspense fallback={<AdminRouteState />}>
                <AdminArea />
              </Suspense>
            }
          />
          <Route
            path="app/produk/impor"
            element={<AccountArea section="import" />}
          />
          <Route
            path="app/kasir/riwayat"
            element={<AccountArea section="sales" />}
          />
          <Route
            path="app/kasir/riwayat/:id"
            element={<AccountArea section="receipt" />}
          />
          <Route
            path="app/setoran"
            element={<AccountArea section="settlement" />}
          />
          <Route
            path="app/kasir/koreksi"
            element={<AccountArea section="corrections" />}
          />
          <Route
            path="app/konsinyasi/retur"
            element={<AccountArea section="returns" />}
          />
          <Route
            path="app/konsinyasi/rekonsiliasi"
            element={<AccountArea section="reconciliation" />}
          />
          <Route
            path="app/konsinyasi/pengiriman"
            element={<AccountArea section="shipments" />}
          />
          <Route
            path="dashboard"
            element={
              <Navigate
                to="/app"
                replace
              />
            }
          />
          <Route
            path="*"
            element={
              <section className="container section">
                <h1>Halaman tidak ditemukan</h1>
                <Link
                  className="text-link"
                  to="/"
                >
                  <ArrowLeft size={16} /> Kembali ke beranda
                </Link>
              </section>
            }
          />
        </Route>
      </Routes>
    </Suspense>
  );
}
