<?php
namespace App\Http\Controllers\Api;

use App\Models\Category;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CategoryController
{
    public function index()
    {
        return Category::orderBy('name')->paginate(20);
    }

    public function store(Request $request)
    {
        abort_unless(in_array($request->attributes->get('role'), ['owner', 'manager', 'inventory']), 403);

        $data = $request->validate(['name' => ['required', 'string', 'max:100',
            Rule::unique('categories')->where('business_id', Tenant::id())]]);

        return response()->json(['data' => Category::create($data)], 201);
    }
}
