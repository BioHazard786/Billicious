import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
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
      <label className="flex items-start gap-4 rounded-3xl bg-card p-4">
        <span className="flex-1">
          <span className="block font-semibold">Cloud AI</span>
          <span className="mt-1 block text-sm text-muted-foreground">
            Sends the text of the receipt or your sentence, with the names in the group, to
            Cloudflare. Never the photo. Free, with a daily limit.
          </span>
        </span>
        <Switch checked={settings.cloud} onCheckedChange={(cloud) => change({ cloud })} />
      </label>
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
    <div className="rounded-3xl bg-card p-4">
      <p className="font-semibold">This browser’s own model</p>
      <p className="mt-1 text-sm text-muted-foreground">
        {status === "available"
          ? "Ready. Nothing leaves this device."
          : "Runs on this device and works offline. It takes several gigabytes of space."}
      </p>
      {status === "available" ? null : (
        <Button className="mt-3" disabled={part !== null} onClick={download} variant="secondary">
          {part === null ? "Download it" : `Downloading, ${Math.round(part * 100)}%`}
        </Button>
      )}
    </div>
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
    <form className="rounded-3xl bg-card p-4" onSubmit={connect}>
      <p className="font-semibold">Your own AI server</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Ollama, LM Studio or anything else that speaks the OpenAI format. This browser talks to it
        directly.
      </p>
      <FieldGroup className="mt-4 gap-4">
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
            <label className="flex items-center gap-4">
              <span className="flex-1 text-sm">
                This model can look at photos, so send it the receipt itself
              </span>
              <Switch
                checked={server.sees}
                onCheckedChange={(sees) => onChange({ ...server, sees })}
              />
            </label>
          </>
        ) : null}
        {failure ? (
          <p className="text-sm font-medium text-destructive" role="alert">
            {failure}
          </p>
        ) : null}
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
  );
};
