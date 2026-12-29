import { useState } from 'react';
import { z } from 'zod';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { Form, Input, Select, FormPanel } from '@/components/ui/form';
import { QueryState } from '@/components/ui/query-state';
import {
  flattenCategories,
  useCategories,
} from '@/features/categories/api/get-categories';
import {
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from '@/features/seller/api/categories';
import { confirmDelete } from '@/utils/confirm-delete';
import { randomId } from '@/utils/random-id';
import { slugify } from '@/utils/slugify';

const categorySchema = z.object({
  name: z.string().min(1, 'Required').max(100),
  parent_id: z.coerce.number<number | string>().optional(),
});

const SellerCategoriesRoute = () => {
  const categoriesQuery = useCategories();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();
  const [editingId, setEditingId] = useState<number | null>(null);
  const categories = flattenCategories(categoriesQuery.data ?? []);

  return (
    <ContentLayout title="Categories">
      <Head title="Categories" />
      <div className="grid gap-6 lg:grid-cols-3">
        <FormPanel title="Create category" openLabel="New category">
          <Form
            schema={categorySchema}
            onSubmit={(v) =>
              createCategory.mutate({
                name: v.name,
                slug: slugify(v.name).slice(0, 100) || randomId(),
                parent_id: v.parent_id ? Number(v.parent_id) : null,
              })
            }
          >
            {({ register, formState }) => (
              <>
                <Input
                  label="Name"
                  registration={register('name')}
                  error={formState.errors['name']}
                />
                <Select
                  label="Parent category (optional)"
                  registration={register('parent_id')}
                  error={formState.errors['parent_id']}
                  options={[
                    { label: 'None (top level)', value: '' },
                    ...categories.map((c) => ({
                      label: c.name,
                      value: c.id,
                    })),
                  ]}
                />
                <Button
                  type="submit"
                  size="sm"
                  isLoading={createCategory.isPending}
                >
                  Create
                </Button>
              </>
            )}
          </Form>
        </FormPanel>

        <section className="min-w-0 space-y-2 lg:col-span-2">
          {categories.map((c) => (
            <div key={c.id} className="rounded border bg-card p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">{c.name}</p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setEditingId(editingId === c.id ? null : c.id)
                    }
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    isLoading={deleteCategory.isPending}
                    onClick={confirmDelete(() => deleteCategory.mutate(c.id))}
                  >
                    Delete
                  </Button>
                </div>
              </div>
              {editingId === c.id && (
                <Form
                  schema={categorySchema}
                  options={{
                    defaultValues: {
                      name: c.name,
                      parent_id: c.parent_id ?? undefined,
                    },
                  }}
                  onSubmit={(v) =>
                    updateCategory.mutate(
                      {
                        id: c.id,
                        body: {
                          name: v.name,
                          slug: c.slug,
                          parent_id: v.parent_id ? Number(v.parent_id) : null,
                        },
                      },
                      { onSuccess: () => setEditingId(null) },
                    )
                  }
                >
                  {({ register, formState }) => (
                    <>
                      <Input
                        label="Name"
                        registration={register('name')}
                        error={formState.errors['name']}
                      />
                      <Select
                        label="Parent category (optional)"
                        registration={register('parent_id')}
                        error={formState.errors['parent_id']}
                        options={[
                          { label: 'None (top level)', value: '' },
                          ...categories
                            .filter((p) => p.id !== c.id)
                            .map((p) => ({
                              label: p.name,
                              value: p.id,
                            })),
                        ]}
                      />
                      <Button
                        type="submit"
                        size="sm"
                        isLoading={updateCategory.isPending}
                      >
                        Save
                      </Button>
                    </>
                  )}
                </Form>
              )}
            </div>
          ))}
          <QueryState
            isLoading={categoriesQuery.isLoading}
            isError={categoriesQuery.isError}
            onRetry={() => categoriesQuery.refetch()}
            loadingLabel="Loading categories"
            errorMessage="Could not load this list."
            skeletonClassName="h-16 w-full"
            skeletonCount={2}
          />
          {categories.length === 0 &&
            !categoriesQuery.isLoading &&
            !categoriesQuery.isError && (
              <p className="text-sm text-muted-foreground">
                No categories yet.
              </p>
            )}
        </section>
      </div>
    </ContentLayout>
  );
};

export default SellerCategoriesRoute;
