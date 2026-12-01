import { useEffect, useState } from 'react';
import { ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { OperatorUser } from '../types/index.ts';

interface TeamMember extends OperatorUser {
  _id?: string;
}

export function TeamRbacPanel() {
  const { authFetch, user: currentUser } = useAuth();
  const [users, setUsers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/admin/users');
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load team.');
      setUsers(json.data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const updateMember = async (
    id: string,
    payload: { role?: 'analyst' | 'admin'; isActive?: boolean }
  ) => {
    setError(null);
    try {
      const res = await authFetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Update failed.');
      await loadUsers();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E4E7EC]">
        <h2 className="text-sm font-semibold text-[#101828]">SOC Operators &amp; RBAC Directory</h2>
        <p className="text-xs text-[#475467] mt-0.5">
          Manage role-based access control between Security Analyst (Tenant) and SOC Lead (Admin)
        </p>
      </div>

      {error && (
        <div className="m-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-xs text-[#667085]">Loading operator directory...</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E7EC] text-[11px] font-semibold text-[#475467] bg-[#F9FAFB]">
                <th className="py-2.5 px-4">Operator</th>
                <th className="py-2.5 px-4">Department</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">Account State</th>
                <th className="py-2.5 px-4 text-right">RBAC Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {users.map((member) => {
                const uid = member._id || member.id;
                const isSelf = uid === currentUser?.id;
                return (
                  <tr key={uid} className="hover:bg-[#F9FAFB]">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#101828]">{member.name}</div>
                      <div className="text-[11px] text-[#667085] font-mono">{member.email}</div>
                    </td>
                    <td className="py-3 px-4 text-[#475467]">{member.department}</td>
                    <td className="py-3 px-4">
                      <span
                        className={
                          member.role === 'admin'
                            ? 'text-rose-600 font-semibold'
                            : 'text-[#344054] font-medium'
                        }
                      >
                        {member.role === 'admin' ? 'SOC Lead (Admin)' : 'Security Analyst'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={member.isActive ? 'text-emerald-700 font-medium' : 'text-rose-600 font-medium'}>
                        {member.isActive ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {isSelf ? (
                        <span className="text-[#667085]">Current Session</span>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateMember(uid, {
                                role: member.role === 'admin' ? 'analyst' : 'admin',
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-[#D0D5DD] text-[#344054] hover:bg-[#F4F5F7] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-rose-600" />
                            {member.role === 'admin' ? 'Demote to Analyst' : 'Promote to SOC Lead'}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateMember(uid, { isActive: !member.isActive })}
                            className="px-2.5 py-1.5 rounded-lg border border-[#D0D5DD] text-[#344054] hover:bg-[#F4F5F7] inline-flex items-center gap-1 cursor-pointer"
                          >
                            {member.isActive ? (
                              <>
                                <UserX className="w-3.5 h-3.5 text-rose-600" />
                                Suspend
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                                Activate
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
