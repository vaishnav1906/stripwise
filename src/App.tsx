import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { Layout } from "./components/Layout";
import About from "./pages/About";
import Check from "./pages/Check";
import { ConditionPage, ConditionsIndex } from "./pages/Conditions";
import Coverage from "./pages/Coverage";
import Home from "./pages/Home";
import Lookup from "./pages/Lookup";
import MedicinePage from "./pages/Medicine";
import MyList from "./pages/MyList";
import NotFound from "./pages/NotFound";
import Photo from "./pages/Photo";
import Print from "./pages/Print";
import Privacy from "./pages/Privacy";
import ProductPage from "./pages/Product";
import ReadStrip from "./pages/ReadStrip";
import Search from "./pages/Search";
import Stores from "./pages/Stores";

/** Old or alternative addresses keep working: they forward to the real page (the server does this too). */
function Forward({ to }: { to: (params: Record<string, string | undefined>) => string }) {
  const params = useParams();
  const { search } = useLocation();
  const target = to(params);
  return <Navigate to={target.includes("#") || !search ? target : `${target}${search}`} replace />;
}

export const routes = (
  <Routes>
    <Route element={<Layout />}>
      <Route index element={<Home />} />
      <Route path="search" element={<Search />} />
      <Route path="m/:id" element={<MedicinePage />} />
      <Route path="p/:shard/:id" element={<ProductPage />} />
      <Route path="lookup" element={<Lookup />} />
      <Route path="check" element={<Check />} />
      <Route path="photo" element={<Photo />} />
      <Route path="list" element={<MyList />} />
      <Route path="list/print" element={<Print />} />
      <Route path="coverage" element={<Coverage />} />
      <Route path="strip" element={<ReadStrip />} />
      <Route path="stores" element={<Stores />} />
      <Route path="conditions" element={<ConditionsIndex />} />
      <Route path="conditions/:id" element={<ConditionPage />} />
      <Route path="about" element={<About />} />
      <Route path="privacy" element={<Privacy />} />
      <Route path="medicine/:id" element={<Forward to={(p) => `/m/${p.id}`} />} />
      <Route path="compare" element={<Forward to={() => "/check"} />} />
      <Route path="my-medicines" element={<Forward to={() => "/list"} />} />
      <Route path="how-it-works" element={<Forward to={() => "/about"} />} />
      <Route path="data" element={<Forward to={() => "/about#data"} />} />
      <Route path="*" element={<NotFound />} />
    </Route>
  </Routes>
);

export default function App() {
  return <BrowserRouter>{routes}</BrowserRouter>;
}
