import { Button } from "@/components/ui/button";

type CRMFooterProps = {
  onCancel: () => void;
  addLabel?: string;
};

export function CRMFooter({ onCancel, addLabel = "Add" }: CRMFooterProps) {
  return (
    <div className="mt-4 flex items-center justify-between border-t bg-white px-4 py-3">
      <div className="flex items-center gap-2">
        <Button type="submit" className="h-9 min-w-[70px] px-5 font-medium">
          {addLabel}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel} className="h-9 min-w-[70px] px-5 font-medium">
          Cancel
        </Button>
      </div>
    </div>
  );
}
