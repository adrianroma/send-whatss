import { DocumentsManager } from "@/components/documents-manager";

export default function DocumentsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Documents</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Carga los archivos que el bot usará como base de conocimiento (RAG) para responder por WhatsApp.
        </p>
      </div>
      <DocumentsManager />
    </div>
  );
}
