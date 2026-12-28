import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useUoMStore, UoMGroup } from "@/stores/useUoMStore";

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (group: UoMGroup) => void;
}

export function UoMGroupSelectorDialog({ open, onClose, onSelect }: Props) {
  const { groups, isGroupsLoading, loadUoMGroups } = useUoMStore();
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!open) return;
    loadUoMGroups();
  }, [open, loadUoMGroups]);

  const handleSelect = (group: UoMGroup) => {
    onSelect(group);
    handleClose();
  };

  const handleClose = () => {
    setSearch("");
    onClose();
  };

  const filteredGroups = useMemo(() => {
    const term = search.toLowerCase();
    return groups.filter((g) => g.GroupName.toLowerCase().includes(term));
  }, [groups, search]);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Select UoM Group</DialogTitle>
        </DialogHeader>

        <div className="flex gap-2 mb-2">
          <Input
            placeholder="Search groups..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <ScrollArea className="h-72 border rounded">
          <table className="w-full text-sm">
            <thead className="bg-gray-100 sticky top-0">
              <tr>
                <th className="p-2 text-left">Group Name</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {isGroupsLoading ? (
                <tr>
                  <td className="p-4 text-center">Loading groups...</td>
                </tr>
              ) : filteredGroups.length === 0 ? (
                <tr>
                  <td className="p-4 text-center">No groups found.</td>
                </tr>
              ) : (
                filteredGroups.map((g) => (
                  <tr
                    key={g.AbsEntry}
                    onClick={() => handleSelect(g)}
                    className="hover:bg-gray-100 cursor-pointer"
                  >
                    <td className="p-2 font-medium">{g.GroupName}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </ScrollArea>

        <div className="flex justify-end mt-4">
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
