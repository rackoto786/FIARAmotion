import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { User, UserRole, ROLE_LABELS } from '@/types';
import { userService } from '@/services/users';
import { toast } from 'sonner';

interface EditUserDialogProps {
    user: User | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSuccess: () => void;
}

export const EditUserDialog: React.FC<EditUserDialogProps> = ({
    user,
    open,
    onOpenChange,
    onSuccess,
}) => {
    const [name, setName] = useState(user?.name || '');
    const [matricule, setMatricule] = useState(user?.email || '');
    const [profileEmail, setProfileEmail] = useState(user?.profileEmail || '');
    const [role, setRole] = useState<UserRole | ''>(user?.role || '');
    const [loading, setLoading] = useState(false);

    // Update local state when user prop changes
    React.useEffect(() => {
        if (user) {
            setName(user.name);
            setMatricule(user.email);
            setProfileEmail(user.profileEmail || '');
            setRole(user.role);
        }
    }, [user]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !role || !name || !matricule) return;

        try {
            setLoading(true);
            await userService.update(user.id, {
                name,
                email: matricule,
                profileEmail,
                role
            });
            toast.success('Informations mises à jour avec succès');
            onSuccess();
            onOpenChange(false);
        } catch (error) {
            console.error('Failed to update user', error);
            toast.error('Erreur lors de la mise à jour');
        } finally {
            setLoading(false);
        }
    };

    if (!user) return null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Modifier l'utilisateur</DialogTitle>
                    <DialogDescription>
                        Mettez à jour les informations de {user.name}.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="name">Nom complet</Label>
                        <Input
                            id="name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="matricule">Matricule (Connexion)</Label>
                        <Input
                            id="matricule"
                            value={matricule}
                            onChange={(e) => setMatricule(e.target.value)}
                            required
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="profileEmail">Adresse email valide</Label>
                        <Input
                            id="profileEmail"
                            type="email"
                            value={profileEmail}
                            onChange={(e) => setProfileEmail(e.target.value)}
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="role">Rôle</Label>
                        <Select
                            value={role}
                            onValueChange={(value) => setRole(value as UserRole)}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Sélectionner un rôle" />
                            </SelectTrigger>
                            <SelectContent>
                                {Object.entries(ROLE_LABELS).map(([value, label]) => (
                                    <SelectItem key={value} value={value}>
                                        {label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Annuler
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading ? 'Enregistrement...' : 'Enregistrer'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};
