import React, { useState } from "react";
import {
  useAuthInfo,
  RequiredAuthProvider,
  RedirectToLogin,
} from "@propelauth/react";
import {
  Alert,
  Box,
  Grid,
  Typography,
  Card,
  CardContent,
  CardActionArea,
  Divider,
  useMediaQuery,
  useTheme,
  Avatar,
  Paper,
} from "@mui/material";
import AdminPage from "../../components/admin/AdminPage";
import { styled } from "@mui/system";
import NextLink from "next/link";
import DashboardIcon from "@mui/icons-material/Dashboard";
import {
  hasAnyPermission,
  orgCanCheckIn,
  orgIsFullAdmin,
} from "../../lib/adminPermissions";
import { ADMIN_PAGES, pagePermissions } from "../../lib/adminPages";
import useHackathonEvents from "../../hooks/use-hackathon-events";
import { newestEventId } from "../../lib/newestEvent";

// Cards come from the shared registry (src/lib/adminPages.js — also feeds the
// nav bar) and are filtered by each page's `permissions` (any-of; default =
// volunteer.admin). A `checkin.admin`-only desk helper therefore lands on a
// one-card dashboard.

const StyledCard = styled(Card)(({ theme }) => ({
  height: "100%",
  display: "flex",
  flexDirection: "column",
  transition: "transform 0.2s ease-in-out, box-shadow 0.2s ease-in-out",
  "&:hover": {
    transform: "translateY(-5px)",
    boxShadow: theme.shadows[8],
  },
}));

const IconWrapper = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "center",
  padding: theme.spacing(2, 0),
}));

const AdminDashboard = () => {
  const { isLoggedIn, userClass } = useAuthInfo();
  const org = userClass?.getOrgByName("Opportunity Hack Org");
  const isAdmin = orgIsFullAdmin(org);
  const canView = orgCanCheckIn(org);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  // Desk helpers go straight to the newest current event's check-in.
  const { hackathons: currentEvents = [], loading: eventsLoading } =
    useHackathonEvents("current") || {};
  const checkInEventId = newestEventId(currentEvents);
  const visiblePages = ADMIN_PAGES.filter((page) =>
    hasAnyPermission(org, pagePermissions(page)),
  ).map((page) =>
    page.path === "/admin/check-in" && checkInEventId
      ? {
          ...page,
          path: `/admin/check-in?event_id=${encodeURIComponent(checkInEventId)}`,
        }
      : page,
  );

  if (!canView) {
    return (
      <RequiredAuthProvider
        authUrl={process.env.NEXT_PUBLIC_REACT_APP_AUTH_URL}
        displayIfLoggedOut={
          <RedirectToLogin
            postLoginRedirectUrl={
              typeof window !== "undefined" ? window.location.href : ""
            }
          />
        }
      >
        <AdminPage title="Admin Dashboard" isAdmin={false}>
          <Typography>You do not have permission to view this page.</Typography>
        </AdminPage>
      </RequiredAuthProvider>
    );
  }

  return (
    <RequiredAuthProvider
      authUrl={process.env.NEXT_PUBLIC_REACT_APP_AUTH_URL}
      displayIfLoggedOut={
        <RedirectToLogin
          postLoginRedirectUrl={
            typeof window !== "undefined" ? window.location.href : ""
          }
        />
      }
    >
      <AdminPage title="Admin Dashboard" isAdmin={isAdmin}>
        <Paper
          elevation={0}
          sx={{
            p: 3,
            mb: 4,
            borderRadius: 2,
            bgcolor: "#f9f9f9",
            border: "1px solid #e0e0e0",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
            <DashboardIcon color="primary" sx={{ mr: 2, fontSize: 40 }} />
            <Typography variant="h5" component="h2">
              Opportunity Hack Admin Dashboard
            </Typography>
          </Box>
          <Typography variant="body1" color="text.secondary" paragraph>
            Welcome to the admin dashboard. Manage the Opportunity Hack platform
            from this central location. Select one of the management sections
            below to get started.
          </Typography>
        </Paper>

        {/* A desk helper's only card needs a current event — without one
            /admin/check-in sends them straight back here. Say why. */}
        {!isAdmin && !eventsLoading && !checkInEventId && (
          <Alert severity="info" sx={{ mb: 3 }}>
            No hackathon is running right now, so check-in isn&apos;t open yet.
            It opens on the first day of the event.
          </Alert>
        )}

        <Grid container spacing={isMobile ? 2 : 3}>
          {visiblePages.map((page) => (
            <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={page.path}>
              <NextLink href={page.path} passHref legacyBehavior>
                <Box
                  component="a"
                  sx={{ textDecoration: "none", display: "block" }}
                >
                  <StyledCard>
                    <CardActionArea
                      sx={{
                        height: "100%",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "stretch",
                      }}
                    >
                      <IconWrapper>
                        <Avatar
                          sx={{
                            bgcolor: "white",
                            width: 60,
                            height: 60,
                            boxShadow: 1,
                          }}
                        >
                          <page.Icon
                            fontSize="large"
                            sx={{ color: page.color }}
                          />
                        </Avatar>
                      </IconWrapper>
                      <CardContent
                        sx={{
                          flexGrow: 1,
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >
                        <Typography
                          gutterBottom
                          variant="h6"
                          component="h2"
                          align="center"
                        >
                          {page.label}
                        </Typography>
                        <Divider sx={{ my: 1 }} />
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          align="center"
                        >
                          {page.description}
                        </Typography>
                      </CardContent>
                    </CardActionArea>
                  </StyledCard>
                </Box>
              </NextLink>
            </Grid>
          ))}
        </Grid>
      </AdminPage>
    </RequiredAuthProvider>
  );
};

export default AdminDashboard;
