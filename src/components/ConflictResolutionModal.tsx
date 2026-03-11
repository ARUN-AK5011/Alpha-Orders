import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "./ui/dialog";
import { Button } from "./ui/button";
import { Product } from "../types";
import { Badge } from "./ui/badge";

interface ConflictResolutionModalProps {
  isOpen: boolean;
  localProduct: Product | null;
  serverProduct: Product | null;
  onResolve: (strategy: 'local' | 'server') => void;
  onCancel: () => void;
}

export function ConflictResolutionModal({
  isOpen,
  localProduct,
  serverProduct,
  onResolve,
  onCancel
}: ConflictResolutionModalProps) {
  if (!localProduct || !serverProduct) return null;

  const formatDate = (ts?: number) => ts ? new Date(ts).toLocaleString() : 'Unknown';

  return (
    <Dialog open={isOpen} onOpenChange={onCancel}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle className="text-red-600">Data Conflict Detected</DialogTitle>
          <DialogDescription>
            This product has been modified by another user since you last loaded it. Please choose which version to keep.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-6 mt-4">
          {/* Local Version */}
          <div className="border rounded-lg p-4 bg-stone-50 border-stone-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">Your Version</h3>
              <Badge variant="secondary">Last Updated: {formatDate(localProduct.updatedAt)}</Badge>
            </div>
            <div className="space-y-2 text-sm">
              <p><strong>Name:</strong> {localProduct.name}</p>
              <p><strong>Price:</strong> ${localProduct.price.toFixed(2)}</p>
              <p><strong>Category:</strong> {localProduct.category}</p>
              <p><strong>Available:</strong> {localProduct.available ? 'Yes' : 'No'}</p>
              <p><strong>Description:</strong> {localProduct.description}</p>
            </div>
          </div>

          {/* Server Version */}
          <div className="border rounded-lg p-4 bg-blue-50 border-blue-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg text-blue-800">Server Version</h3>
              <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-200">Last Updated: {formatDate(serverProduct.updatedAt)}</Badge>
            </div>
            <div className="space-y-2 text-sm text-blue-900">
              <p><strong>Name:</strong> {serverProduct.name}</p>
              <p><strong>Price:</strong> ${serverProduct.price.toFixed(2)}</p>
              <p><strong>Category:</strong> {serverProduct.category}</p>
              <p><strong>Available:</strong> {serverProduct.available ? 'Yes' : 'No'}</p>
              <p><strong>Description:</strong> {serverProduct.description}</p>
            </div>
          </div>
        </div>

        <DialogFooter className="mt-6 gap-3">
          <Button variant="outline" onClick={() => onResolve('server')} className="flex-1 border-blue-200 text-blue-700 hover:bg-blue-50 hover:text-blue-800">
            Discard My Changes (Keep Server)
          </Button>
          <Button onClick={() => onResolve('local')} className="flex-1 bg-red-600 hover:bg-red-700 text-white">
            Overwrite Server (Keep Mine)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
