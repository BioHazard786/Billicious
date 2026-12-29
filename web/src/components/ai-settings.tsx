import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { browserModelStatus, downloadBrowserModel } from "@/lib/ai/browser-model";
import { listModels } from "@/lib/ai/own-server";
import { readAiSettings, saveAiSettings, type AiSettings as Settings } from "@/lib/ai/settings";

export const AiSettings = () => {
  const [settings, setSettings] = useState(readAiSettings);
  const change = (part: Partial<Settings>) => {
    const next = { ...settings, ...part };
    saveAiSettings(next);
    setSettings(next);
  };

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">
        Scanning a receipt and describing an expense work without any of this. A model makes the
        result better. Your own server is tried first, then this browser’s model, then cloud AI.
      </p>
      <OwnServer onChange={(server) => change({ server })} server={settings.server} />
      <BrowserModel />
      <Field className="rounded-3xl bg-card p-4" orientation="horizontal">
        <FieldContent>
          <FieldLabel className="text-base font-semibold" htmlFor="ai-cloud">
            Cloud AI
          </FieldLabel>
          <FieldDescription id="ai-cloud-hint">
            Sends the text of the receipt or your sentence, with the names in the group, to
            Cloudflare. Never the photo. Free, with a daily limit.
          </FieldDescription>
        </FieldContent>
        <Switch
          aria-describedby="ai-cloud-hint"
          checked={settings.cloud}
          id="ai-cloud"
          onCheckedChange={(cloud) => change({ cloud })}
        />
      </Field>
    </div>
  );
};

const BrowserModel = () => {
  const [status, setStatus] =
    useState<Awaited<ReturnType<typeof browserModelStatus>>>("unavailable");
  const [part, setPart] = useState<number | null>(null);

  useEffect(() => {
    void browserModelStatus().then(setStatus);
  }, []);

  if (status === "unavailable") return null;
  const download = async () => {
    setPart(0);
    try {
      await downloadBrowserModel(setPart);
      setStatus("available");
    } catch (error) {
      console.warn(error);
      toast.add({ title: "The download didn’t finish. Try again.", type: "error" });
    } finally {
      setPart(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>This browser’s own model</CardTitle>
        <CardDescription>
          {status === "available"
            ? "Ready. Nothing leaves this device."
            : "Runs on this device and works offline. It takes several gigabytes of space."}
        </CardDescription>
      </CardHeader>
      {status === "available" ? null : (
        <CardContent>
          {part === null ? (
            <Button onClick={download} variant="secondary">
              Download it
            </Button>
          ) : (
            <Progress value={Math.round(part * 100)}>
              <ProgressLabel>Downloading</ProgressLabel>
              <ProgressValue />
            </Progress>
          )}
        </CardContent>
      )}
    </Card>
  );
};

const OwnServer = ({
  onChange,
  server,
}: {
  onChange: (server: Settings["server"]) => void;
  server: Settings["server"];
}) => {
  const [url, setUrl] = useState(server?.url ?? "");
  const [key, setKey] = useState(server?.key ?? "");
  const [models, setModels] = useState<string[]>(server ? [server.model] : []);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const connect = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      const found = await listModels({ key, url });
      const model = found.find((id) => id === server?.model) ?? found[0];
      if (!model) {
        setFailure("That server has no models yet. Download one there first.");
        return;
      }
      setModels(found);
      onChange({ key, model, sees: server?.sees ?? false, url });
    } catch (error) {
      console.warn(error);
      setFailure(
        "No answer. Check the address, that the server is running, and that it allows requests from this site.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your own AI server</CardTitle>
        <CardDescription>
          Ollama, LM Studio or anything else that speaks the OpenAI format. This browser talks to it
          directly.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={connect}>
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="ai-url">Address</FieldLabel>
              <Input
                autoCapitalize="none"
                className="bg-background"
                id="ai-url"
                onChange={(event) => setUrl(event.currentTarget.value.trim())}
                placeholder="http://localhost:11434/v1"
                required
                spellCheck={false}
                type="url"
                value={url}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="ai-key">Key, if it needs one</FieldLabel>
              <Input
                autoComplete="off"
                className="bg-background"
                id="ai-key"
                onChange={(event) => setKey(event.currentTarget.value.trim())}
                type="password"
                value={key}
              />
              <FieldDescription>
                Stays on this device and is removed when you sign out.
              </FieldDescription>
            </Field>
            {server ? (
              <>
                <Field>
                  <FieldLabel htmlFor="ai-model">Model</FieldLabel>
                  <NativeSelect
                    className="[&>select]:bg-background"
                    id="ai-model"
                    onChange={(event) => onChange({ ...server, model: event.currentTarget.value })}
                    value={server.model}
                  >
                    {models.map((id) => (
                      <NativeSelectOption key={id} value={id}>
                        {id}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
                <Field orientation="horizontal">
                  <FieldLabel className="font-normal" htmlFor="ai-sees">
                    This model can look at photos, so send it the receipt itself
                  </FieldLabel>
                  <Switch
                    checked={server.sees}
                    id="ai-sees"
                    onCheckedChange={(sees) => onChange({ ...server, sees })}
                  />
                </Field>
              </>
            ) : null}
            {failure ? <FieldError>{failure}</FieldError> : null}
            <div className="flex gap-2">
              <Button disabled={busy} type="submit">
                {server ? "Check again" : "Connect"}
              </Button>
              {server ? (
                <Button
                  onClick={() => {
                    onChange(null);
                    setUrl("");
                    setKey("");
                    setModels([]);
                  }}
                  variant="ghost"
                >
                  Disconnect
                </Button>
              ) : null}
            </div>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
};
