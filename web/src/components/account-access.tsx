import {
  CopyIcon,
  DesktopIcon,
  DeviceMobileIcon,
  DeviceTabletIcon,
  PlugsConnectedIcon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";

import type { Access } from "@/api/access";
import { AccountRow, AccountSection } from "@/components/account-section";
import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { api, describeError } from "@/lib/api";
import { today } from "@/lib/dates";
import { copyText } from "@/lib/share";
import { showDate } from "@/lib/show-date";
import { describeDevice } from "@/lib/user-agent";

const DEVICE_ICONS = {
  desktop: DesktopIcon,
  mobile: DeviceMobileIcon,
  tablet: DeviceTabletIcon,
};

const showSince = (time: number) => showDate(today(new Date(time)));

/** The devices and apps that can reach this account. The server knows them, so it needs a connection. */
export const AccountAccess = () => {
  const [access, setAccess] = useState<Access>();
  const [failure, setFailure] = useState("");

  const load = useCallback(
    () =>
      api<Access>("GET", "access").then(setAccess, (error: unknown) =>
        setFailure(describeError(error)),
      ),
    [],
  );
  useEffect(() => void load(), [load]);

  const remove = async (path: string) => {
    await api("DELETE", `access/${path}`);
    await load();
  };

  const waiting = failure ? (
    <p className="text-muted-foreground">{failure}</p>
  ) : access ? null : (
    <Loader />
  );
  const address = `${location.origin}/api/mcp`;

  return (
    <>
      <AccountSection title="Signed-in devices">
        {waiting}
        <ul>
          {access?.devices.map(({ current, id, since, userAgent }) => {
            const { kind, label } = describeDevice(userAgent);
            return (
              <AccountRow
                detail={`Since ${showSince(since)}`}
                icon={DEVICE_ICONS[kind]}
                key={id}
                title={label}
              >
                {current ? (
                  <span className="text-sm text-muted-foreground">This device</span>
                ) : (
                  <ConfirmButton
                    action="Sign out"
                    aria-label={`Sign out ${label}`}
                    description="It gets nothing new and no notifications, but keeps what it already saved. Connected apps stay connected."
                    onConfirm={() => remove(`sessions/${encodeURIComponent(id)}`)}
                    size="sm"
                    title={`Sign out ${label}?`}
                    variant="secondary"
                  >
                    Sign out
                  </ConfirmButton>
                )}
              </AccountRow>
            );
          })}
        </ul>
      </AccountSection>

      <AccountSection title="Connected apps">
        <p className="mb-3 text-sm text-muted-foreground">
          Let Claude, ChatGPT or another AI assistant look up and add expenses for you. Add this
          address as a connector in its settings.
        </p>
        <Button
          className="max-w-full"
          onClick={() => copyText(address, "Address copied")}
          variant="secondary"
        >
          <CopyIcon data-icon="inline-start" weight="bold" />
          <span className="truncate">{address}</span>
        </Button>
        <ul className="mt-2">
          {access?.apps.map(({ clientId, name, sendsTo, since }) => {
            const title = name ?? "Unnamed app";
            return (
              <AccountRow
                detail={[sendsTo, since && `since ${showSince(since)}`].filter(Boolean).join(", ")}
                icon={PlugsConnectedIcon}
                key={clientId}
                title={title}
              >
                <ConfirmButton
                  action="Disconnect"
                  aria-label={`Disconnect ${title}`}
                  description="It can’t see or add anything from now on. To use it again, connect it again in the app itself."
                  onConfirm={() => remove(`apps/${encodeURIComponent(clientId)}`)}
                  size="sm"
                  title={`Disconnect ${title}?`}
                  variant="secondary"
                >
                  Disconnect
                </ConfirmButton>
              </AccountRow>
            );
          })}
        </ul>
      </AccountSection>
    </>
  );
};
