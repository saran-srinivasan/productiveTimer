import React from "react";
import { Link } from "@tanstack/react-router";
import { EmptyState, PageHeader } from "../components/ui";

export function NotFoundPage() {
  return (
    <div className="notfound">
      <div className="notfound__code num text-grad-train" aria-hidden="true">404</div>
      <PageHeader title="Page not found" />
      <EmptyState
        icon="search"
        title="Nothing lives at this address"
        body="The page may have moved. Head back to Today."
        action={<Link to="/" className="btn btn--primary btn--md">Go to Today</Link>}
      />
    </div>
  );
}
