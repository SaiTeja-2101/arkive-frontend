"use client";

import type { BackendFile } from "@/lib/api";
import { TextIndexStatus } from "./TextIndexStatus";

export function WordIndexStatus({ file }: { file: BackendFile }) {
  return <TextIndexStatus file={file} kind="word" />;
}
