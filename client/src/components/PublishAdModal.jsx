import { useState } from "react";
import { Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, Textarea } from "@heroui/react";
import { api } from "../lib/api";

import { prepareThumbnail } from "../lib/prepareThumbnail";

export function PublishAdModal({ onClose, onPublished }) {
  const [thumbnail, setThumbnail] = useState("");
  const [message, setMessage] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  async function selectImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setThumbnail("");
    setError("");
    setWorking(true);
    try { setThumbnail(await prepareThumbnail(file)); }
    catch (err) { setError(err.message || "Could not read this image."); }
    finally { setWorking(false); }
  }
  async function publish(event) {
    event.preventDefault();
    if (working || !thumbnail || !message.trim()) return;
    setWorking(true);
    setError("");
    try {
      await api.post("/quick-options/ads", { thumbnail, message: message.trim() });
      onPublished();
    } catch (err) { setError(err.message); setWorking(false); }
  }
  return <Modal isOpen onClose={onClose} isDismissable={!working} isKeyboardDismissDisabled={working} hideCloseButton={working} scrollBehavior="inside" backdrop="blur">
    <ModalContent><form onSubmit={publish}>
      <ModalHeader>Publish ad</ModalHeader>
      <ModalBody className="gap-4">
        <label className="grid gap-2 text-sm">Thumbnail
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={working} onChange={selectImage}
            className="w-full rounded-xl border border-default-200 p-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-default-100 file:px-3 file:py-2" />
        </label>
        {thumbnail && <img alt="Thumbnail preview" src={"data:image/jpeg;base64," + thumbnail} className="max-h-36 w-full rounded-xl bg-content2 object-contain" />}
        <Textarea label="Ad message" value={message} onValueChange={setMessage} maxLength={500} isRequired />
        <p className="text-xs text-default-500">Publishing replaces the current home ad. Each home load shows it for five seconds.</p>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </ModalBody>
      <ModalFooter><Button variant="light" onPress={onClose} isDisabled={working}>Cancel</Button>
        <Button type="submit" color="primary" isLoading={working} isDisabled={working || !thumbnail || !message.trim()}>Publish ad</Button>
      </ModalFooter>
    </form></ModalContent>
  </Modal>;
}
