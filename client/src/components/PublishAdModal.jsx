import { useState } from "react";
import { Button, Input, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, Textarea } from "@heroui/react";
import { api, userMessage } from "../lib/api";
import { prepareThumbnail } from "../lib/prepareThumbnail";

export function PublishAdModal({ ad, onClose, onSaved }) {
  const [thumbnail, setThumbnail] = useState("");
  const [message, setMessage] = useState("");
  const [buttonName, setButtonName] = useState(ad?.button?.label ?? "");
  const [buttonLink, setButtonLink] = useState(ad?.button?.url ?? "");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  async function selectImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setThumbnail("");
    setError("");
    setWorking(true);
    try { setThumbnail(await prepareThumbnail(file)); }
    catch (err) { setError(userMessage(err, "Choose a JPG, PNG or WebP image under 10 MB.")); }
    finally { setWorking(false); }
  }
  async function publish(event) {
    event.preventDefault();
    if (working || (!ad && (!thumbnail || !message.trim()))) return;
    const label = buttonName.trim();
    const url = buttonLink.trim();
    if ((label || url) && (!label || !/^https?:\/\/[^\s]+$/i.test(url))) {
      setError("Enter a button name and a full http or https link, or leave both empty.");
      return;
    }
    const button = label ? { label, url } : null;
    setWorking(true);
    setError("");
    try {
      if (ad) await api.post("/quick-options/ads/" + ad.id, { button });
      else await api.post("/quick-options/ads", { thumbnail, message: message.trim(), button });
      onSaved();
    } catch (err) { setError(userMessage(err)); setWorking(false); }
  }
  return <Modal isOpen onClose={onClose} isDismissable={!working} isKeyboardDismissDisabled={working} hideCloseButton={working} scrollBehavior="inside" backdrop="blur">
    <ModalContent><form className="flex min-h-0 flex-col" onSubmit={publish}>
      <ModalHeader>{ad ? "Ad button" : "Publish ad"}</ModalHeader>
      <ModalBody className="gap-4">
        {!ad && <>
          <label className="grid gap-2 text-sm">Thumbnail
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={working} onChange={selectImage}
              className="w-full rounded-xl border border-default-200 p-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-default-100 file:px-3 file:py-2" />
          </label>
          {thumbnail && <img alt="Thumbnail preview" src={"data:image/jpeg;base64," + thumbnail} className="max-h-36 w-full rounded-xl bg-content2 object-contain" />}
          <Textarea label="Ad message" value={message} onValueChange={setMessage} maxLength={500} isRequired />
        </>}
        <fieldset disabled={working} className="grid min-w-0 gap-2 rounded-xl border border-default-200 p-3">
          <legend className="px-1 text-sm font-medium">Optional ad button</legend>
          <Input label="Button name" placeholder="Explore the playlist" value={buttonName} onValueChange={setButtonName} maxLength={60} isRequired={!!buttonLink.trim()} />
          <Input label="Button link" type="url" placeholder="https://example.com/playlist" value={buttonLink} onValueChange={setButtonLink} maxLength={2048} isRequired={!!buttonName.trim()} />
        </fieldset>
        {!ad && <p className="text-xs text-default-500">Publishing replaces the current home ad. Each home load shows it for five seconds.</p>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </ModalBody>
      <ModalFooter><Button variant="light" onPress={onClose} isDisabled={working}>Cancel</Button>
        <Button type="submit" color="primary" isLoading={working} isDisabled={working || (!ad && (!thumbnail || !message.trim()))}>{ad ? "Save button" : "Publish ad"}</Button>
      </ModalFooter>
    </form></ModalContent>
  </Modal>;
}
