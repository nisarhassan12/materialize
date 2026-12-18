// Copyright Materialize, Inc. and contributors. All rights reserved.
//
// Use of this software is governed by the Business Source License
// included in the LICENSE file.
//
// As of the Change Date specified in that file, in accordance with
// the Business Source License, use of this software will be governed
// by the Apache License, Version 2.0.

import { onUnreadCountChange, show } from "@intercom/messenger-js-sdk";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import React from "react";

import server from "~/api/mocks/server";
import { HELP_CENTER_URL } from "~/externalUrls";
import {
  isIntercomIdentifiedWith,
  resetMessengerStateForTests,
  useIntercom,
} from "~/hooks/useIntercom";
import { renderComponent } from "~/test/utils";

import { ChatNavItem } from "./NavMenu";

vi.mock("@intercom/messenger-js-sdk", () => ({
  Intercom: vi.fn(),
  boot: vi.fn(),
  shutdown: vi.fn(),
  // The running session's user, while a stubbed Messenger is booted.
  whoami: vi.fn(() =>
    (window as unknown as { Intercom?: { booted?: boolean } }).Intercom?.booted
      ? { user_id: "user@example.com", email: "user@example.com" }
      : undefined,
  ),
  update: vi.fn(),
  show: vi.fn(),
  showNewMessage: vi.fn(),
  onShow: vi.fn(),
  onHide: vi.fn(),
  onUnreadCountChange: vi.fn(),
}));

/** An Intercom JWT for the user the `whoami` mock reports. */
const TEST_JWT = [
  "header",
  window.btoa(
    JSON.stringify({ user_id: "user@example.com", email: "user@example.com" }),
  ),
  "sig",
].join(".");

const bootIntercom = () => {
  const intercom = Object.assign(vi.fn(), { booted: true });
  (window as unknown as { Intercom?: unknown }).Intercom = intercom;
};

/** The nav item with the Messenger booted for the user, as the app does. */
const ChatNavItemWithIntercom = () => {
  useIntercom();
  return <ChatNavItem />;
};

describe("ChatNavItem", () => {
  beforeEach(() => {
    server.use(
      http.post("*/api/organization/intercom/jwt", () =>
        HttpResponse.json({ jwt: TEST_JWT }),
      ),
    );
  });

  afterEach(() => {
    delete (window as unknown as { Intercom?: unknown }).Intercom;
    resetMessengerStateForTests();
    vi.resetAllMocks();
  });

  it("opens the Messenger", async () => {
    bootIntercom();
    const user = userEvent.setup();
    await renderComponent(<ChatNavItemWithIntercom />);
    const link = await screen.findByRole("link", { name: "Chat" });

    await waitFor(() => expect(isIntercomIdentifiedWith(TEST_JWT)).toBe(true));

    await user.click(link);
    expect(show).toHaveBeenCalled();
  });

  it("links to the Help Center when the Messenger hasn't booted", async () => {
    const user = userEvent.setup();
    await renderComponent(<ChatNavItemWithIntercom />);
    const link = await screen.findByRole("link", { name: "Chat" });

    expect(link).toHaveAttribute("href", HELP_CENTER_URL);
    await user.click(link);
    expect(show).not.toHaveBeenCalled();
  });

  it("shows a dot driven by the Messenger's unread count", async () => {
    vi.mocked(onUnreadCountChange).mockImplementation((callback) =>
      callback(1),
    );
    bootIntercom();
    await renderComponent(<ChatNavItemWithIntercom />);

    expect(await screen.findByTestId("nav-indicator")).toHaveAttribute(
      "aria-label",
      "1 unread message",
    );
  });

  it("shows no dot when Intercom has not booted", async () => {
    vi.mocked(onUnreadCountChange).mockImplementation((callback) =>
      callback(3),
    );
    await renderComponent(<ChatNavItemWithIntercom />);

    expect(await screen.findByRole("link", { name: "Chat" })).toBeVisible();
    expect(screen.queryByTestId("nav-indicator")).toBeNull();
  });
});
