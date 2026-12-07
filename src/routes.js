import React, { Suspense, lazy } from "react";
import { Route, Navigate } from "react-router-dom";
import MenuPage from "./components/QrMenuPage";
import AdminPanelFirebase from "./components/AdminPanelFirebase";
import LoginForm from "./components/LoginForm";

const BilliardsGamePage = lazy(() => import("./pages/BilliardsGamePage"));

const ADMIN_EMAILS = ["admin@blackball.am","dmin@king.am"];

export const getRoutes = (user) => [
  <Route key="/" path="/" element={<MenuPage />} />,
  <Route
    key="/game"
    path="/game"
    element={
      <Suspense
        fallback={
          <div
            style={{
              minHeight: "100dvh",
              background: "#050706",
              color: "rgba(255,255,255,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "Inter, sans-serif",
              fontSize: "0.85rem",
              letterSpacing: "0.14em",
            }}
          >
            LOADING TABLE...
          </div>
        }
      >
        <BilliardsGamePage />
      </Suspense>
    }
  />,
  <Route
    key="/admin"
    path="/admin"
    element={
      user && ADMIN_EMAILS.includes(user.email) ? (
        <AdminPanelFirebase />
      ) : (
        <LoginForm />
      )
    }
  />,
  <Route key="*" path="*" element={<Navigate to="/" />} />,
];
