// Copyright Materialize, Inc. and contributors. All rights reserved.
//
// Use of this software is governed by the Business Source License
// included in the LICENSE file.
//
// As of the Change Date specified in that file, in accordance with
// the Business Source License, use of this software will be governed
// by the Apache License, Version 2.0.

import React from "react";

import TextLink from "~/components/TextLink";
import { isIntercomIdentifiedWith } from "~/hooks/useIntercom";
import { useToast } from "~/hooks/useToast";

type OpenMessenger = (onUnavailable: () => void) => boolean;

/**
 * Returns click handlers that open the Intercom Messenger instead of
 * following the link when the Messenger is booted with the signed-in user's
 * JWT.
 * Otherwise the link's href (email or the Help Center) is the fallback,
 * including when the Messenger reports booted but never appears. This checks
 * at click time, so a late boot is picked up without waiting for the next
 * readiness check.
 *
 * A Messenger that never appears is only noticed seconds after the click, too
 * late to open a new tab without the popup blocker stepping in, so a new-tab
 * fallback is offered as a link in a toast instead.
 */
export const usePreferIntercom = (jwt: string | undefined) => {
  const toast = useToast({ status: "error", duration: 10_000 });
  return (open: OpenMessenger) => (event: React.MouseEvent<HTMLElement>) => {
    const link = event.currentTarget;
    const followLink = () => {
      const href = link.getAttribute("href");
      if (!href) return;
      if (link.getAttribute("target") !== "_blank") {
        window.location.assign(href);
        return;
      }
      toast({
        isClosable: true,
        description: (
          <>
            Chat didn&apos;t open.{" "}
            <TextLink href={href} isExternal>
              Continue in a new tab ↗
            </TextLink>
          </>
        ),
      });
    };
    if (isIntercomIdentifiedWith(jwt) && open(followLink)) {
      event.preventDefault();
    }
  };
};
