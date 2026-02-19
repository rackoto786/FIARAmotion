import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { User } from '@/types';
import { userService } from '@/services/users';
import { toast } from 'sonner';
import { Key } from 'lucide-react';

interface ResetPasswordDialogProps {
    user: User | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export const ResetPasswordDialog: React.FC<ResetPasswordDialogProps> = ({
    user,
    open,
    onOpenChange,
}) => {
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !password) return;

        try {
            setLoading(true);
            await userService.resetPassword(user.id, password);
            toast.success('Mot de passe mis à jour avec succès');
            onOpenChange(false);
            setPassword('');
        } catch (error) {
            console.error('Failed to reset password', error);
            toast.error('Erreur lors de la réinitialisation');
        } finally {
            setLoading(false);
        }
    };

    if (!user) return null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[400px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-primary">
                        <Key className="h-5 w-5" />
                        Réinitialiser le mot de passe
                    </DialogTitle>
                    <DialogDescription>
                        Définissez un nouveau mot de passe pour {user.name}.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 pt-2">
                    <div className="space-y-2">
                        <Label htmlFor="new-password">Nouveau mot de passe</Label>
                        <Input
                            id="new-password"
                            type="text" // Admin sees what they type
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Entrez le nouveau mot de passe"
                            required
                        />
                        <p className="text-[10px] text-muted-foreground">
                            Transmettez ce mot de passe à l'utilisateur manuellement après validation.
                        </p>
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Annuler
                        </Button>
                        <Button type="submit" disabled={loading} className="glow-primary">
                            {loading ? 'Réinitialisation...' : 'Valider'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};
